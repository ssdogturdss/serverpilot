import { Router, type IRouter } from "express";
import { requireAuth } from "../../middlewares/auth.js";
import { runSshCommand, type SshCredentials } from "../../lib/ssh.js";
import { db, commandHistoryTable, auditLogTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";

const router: IRouter = Router();

function getSshCreds(body: Record<string, unknown>): SshCredentials {
  const ssh = body.ssh as Record<string, unknown>;
  if (!ssh || !ssh.host || !ssh.port || !ssh.username || !ssh.authType) {
    throw new Error("Missing SSH credentials");
  }
  return {
    host: ssh.host as string,
    port: ssh.port as number,
    username: ssh.username as string,
    authType: ssh.authType as "password" | "key",
    password: (ssh.password as string) || null,
    privateKey: (ssh.privateKey as string) || null,
  };
}

async function logAudit(action: string, serverId?: string | null, details?: string) {
  try {
    await db.insert(auditLogTable).values({ action, serverId: serverId || null, details: details || null });
  } catch { /* non-critical */ }
}

// POST /api/proxy/stats
router.post("/proxy/stats", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const serverId = (req.body.serverId as string) || null;

  const script = `python3 -c "
import json, time, socket, shutil
# CPU
try:
  with open('/proc/stat') as f: l1=f.readline().split()[1:]
  time.sleep(0.3)
  with open('/proc/stat') as f: l2=f.readline().split()[1:]
  total=sum(int(b)-int(a) for a,b in zip(l1,l2))
  idle=int(l2[3])-int(l1[3])
  cpu=round((1-idle/total)*100,1) if total>0 else 0.0
except: cpu=0.0
# Memory
try:
  mem={}
  with open('/proc/meminfo') as f:
    for ln in f:
      k,v=ln.split(':'); mem[k.strip()]=int(v.split()[0])
  mt=mem.get('MemTotal',0)*1024
  mf=(mem.get('MemFree',0)+mem.get('Buffers',0)+mem.get('Cached',0))*1024
  mu=mt-mf; mp=round(mu/mt*100,1) if mt>0 else 0
except: mt=mu=mf=mp=0
# Disk
try:
  d=shutil.disk_usage('/'); dt=d.total; du=d.used; df2=d.free; dp=round(du/dt*100,1) if dt>0 else 0
except: dt=du=df2=dp=0
# Uptime, load
try:
  with open('/proc/uptime') as f: uptime=float(f.read().split()[0])
except: uptime=0
try:
  with open('/proc/loadavg') as f: parts=f.read().split(); load=[float(x) for x in parts[:3]]
except: load=[0,0,0]
# Hostname, OS
try: hostname=socket.gethostname()
except: hostname='unknown'
try:
  os_name='Linux'
  with open('/etc/os-release') as f:
    for ln in f:
      if ln.startswith('PRETTY_NAME='): os_name=ln.split('=')[1].strip().strip('\\\"'); break
except: pass
# Temperature
temp=None
try:
  with open('/sys/class/thermal/thermal_zone0/temp') as f: temp=int(f.read().strip())/1000
except: pass
# Network
rx=tx=0
try:
  with open('/proc/net/dev') as f:
    for ln in f:
      if ':' in ln and 'lo' not in ln:
        p=ln.split(':')[1].split(); rx+=int(p[0]); tx+=int(p[8])
except: pass
print(json.dumps({'cpu':cpu,'memory':{'total':mt,'used':mu,'free':mf,'percent':mp},'disk':{'total':dt,'used':du,'free':df2,'percent':dp},'uptime':uptime,'temperature':temp,'loadAvg':load,'hostname':hostname,'os':os_name,'networkRx':rx,'networkTx':tx}))
" 2>&1`;

  try {
    const result = await runSshCommand(creds, script, 20000);
    await logAudit("stats", serverId);
    // Find the JSON line (script outputs JSON on its own line)
    const jsonLine = result.stdout.split("\n").find(l => l.startsWith("{"));
    if (!jsonLine) {
      res.status(500).json({ error: "Could not parse server stats: " + result.stdout });
      return;
    }
    res.json(JSON.parse(jsonLine));
  } catch (err) {
    req.log.error({ err }, "SSH stats error");
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/command
router.post("/proxy/command", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { command, serverId, cwd } = req.body as { command?: string; serverId?: string; cwd?: string };
  if (!command?.trim()) {
    res.status(400).json({ error: "command is required" });
    return;
  }

  const fullCommand = cwd ? `cd ${JSON.stringify(cwd)} && ${command}` : command;

  try {
    const result = await runSshCommand(creds, fullCommand, 60000);

    // Store in history
    const output = result.stdout + (result.stderr ? "\n[stderr]: " + result.stderr : "");
    await db.insert(commandHistoryTable).values({
      serverId: serverId || null,
      command,
      output,
      exitCode: result.exitCode,
    });

    await logAudit("command", serverId, command.slice(0, 200));
    res.json(result);
  } catch (err) {
    req.log.error({ err, command }, "SSH command error");
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// GET /api/proxy/history
router.get("/proxy/history", requireAuth, async (req, res): Promise<void> => {
  const serverId = req.query.serverId as string | undefined;
  const limit = Math.min(parseInt(req.query.limit as string || "50", 10), 200);

  let query = db.select().from(commandHistoryTable).orderBy(desc(commandHistoryTable.createdAt)).limit(limit);

  if (serverId) {
    const entries = await db
      .select()
      .from(commandHistoryTable)
      .where(eq(commandHistoryTable.serverId, serverId))
      .orderBy(desc(commandHistoryTable.createdAt))
      .limit(limit);
    res.json(entries);
    return;
  }

  res.json(await query);
});

// POST /api/proxy/files/list
router.post("/proxy/files/list", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { path, serverId } = req.body as { path?: string; serverId?: string };
  if (!path) {
    res.status(400).json({ error: "path is required" });
    return;
  }

  const script = `python3 -c "
import os, json, stat, time
path = ${JSON.stringify(path)}
entries = []
try:
  for name in sorted(os.listdir(path)):
    try:
      full = os.path.join(path, name)
      st = os.lstat(full)
      mode = st.st_mode
      if stat.S_ISDIR(mode): ftype = 'directory'
      elif stat.S_ISLNK(mode): ftype = 'symlink'
      elif stat.S_ISREG(mode): ftype = 'file'
      else: ftype = 'other'
      perms = oct(stat.S_IMODE(mode))[2:]
      entries.append({'name': name,'path': full,'type': ftype,'size': st.st_size,'permissions': perms,'modifiedAt': time.strftime('%Y-%m-%d %H:%M', time.localtime(st.st_mtime)),'owner': str(st.st_uid)})
    except Exception as e: pass
except Exception as e:
  print(json.dumps({'error': str(e)})); exit(1)
print(json.dumps({'path': path, 'entries': entries}))
" 2>&1`;

  try {
    const result = await runSshCommand(creds, script, 15000);
    const jsonLine = result.stdout.split("\n").find(l => l.startsWith("{"));
    if (!jsonLine) {
      res.status(500).json({ error: "Could not list files: " + result.stdout });
      return;
    }
    const parsed = JSON.parse(jsonLine);
    if (parsed.error) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    await logAudit("files.list", serverId, path);
    res.json(parsed);
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/files/delete
router.post("/proxy/files/delete", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { path, recursive, serverId } = req.body as { path?: string; recursive?: boolean; serverId?: string };
  if (!path) {
    res.status(400).json({ error: "path is required" });
    return;
  }

  const cmd = recursive ? `rm -rf ${JSON.stringify(path)}` : `rm -f ${JSON.stringify(path)} || rmdir ${JSON.stringify(path)}`;

  try {
    const result = await runSshCommand(creds, cmd, 15000);
    await logAudit("files.delete", serverId, path);
    res.json({ success: result.exitCode === 0, message: result.stderr || null });
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/files/rename
router.post("/proxy/files/rename", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { oldPath, newPath, serverId } = req.body as { oldPath?: string; newPath?: string; serverId?: string };
  if (!oldPath || !newPath) {
    res.status(400).json({ error: "oldPath and newPath are required" });
    return;
  }

  try {
    const result = await runSshCommand(creds, `mv ${JSON.stringify(oldPath)} ${JSON.stringify(newPath)}`, 10000);
    await logAudit("files.rename", serverId, `${oldPath} -> ${newPath}`);
    res.json({ success: result.exitCode === 0, message: result.stderr || null });
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/files/mkdir
router.post("/proxy/files/mkdir", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { path, serverId } = req.body as { path?: string; serverId?: string };
  if (!path) {
    res.status(400).json({ error: "path is required" });
    return;
  }

  try {
    const result = await runSshCommand(creds, `mkdir -p ${JSON.stringify(path)}`, 10000);
    await logAudit("files.mkdir", serverId, path);
    res.json({ success: result.exitCode === 0, message: result.stderr || null });
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/docker/containers
router.post("/proxy/docker/containers", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const serverId = (req.body.serverId as string) || null;
  const cmd = `docker ps -a --format '{"id":"{{.ID}}","name":"{{.Names}}","image":"{{.Image}}","status":"{{.Status}}","state":"{{.State}}","ports":"{{.Ports}}","createdAt":"{{.CreatedAt}}"}' 2>&1`;

  try {
    const result = await runSshCommand(creds, cmd, 15000);
    if (result.exitCode !== 0 && result.stderr.includes("permission denied")) {
      res.status(403).json({ error: "Docker permission denied. Run: sudo usermod -aG docker $USER" });
      return;
    }
    const containers = result.stdout
      .split("\n")
      .filter(l => l.startsWith("{"))
      .map(l => { try { return JSON.parse(l); } catch { return null; } })
      .filter(Boolean);
    await logAudit("docker.list", serverId);
    res.json(containers);
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/docker/action
router.post("/proxy/docker/action", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { containerId, action, serverId } = req.body as { containerId?: string; action?: string; serverId?: string };
  if (!containerId || !action) {
    res.status(400).json({ error: "containerId and action are required" });
    return;
  }

  const allowedActions = ["start", "stop", "restart", "remove"];
  if (!allowedActions.includes(action)) {
    res.status(400).json({ error: `Invalid action. Must be one of: ${allowedActions.join(", ")}` });
    return;
  }

  const cmd = action === "remove"
    ? `docker rm -f ${containerId}`
    : `docker ${action} ${containerId}`;

  try {
    const result = await runSshCommand(creds, cmd, 30000);
    await logAudit(`docker.${action}`, serverId, containerId);
    res.json({ success: result.exitCode === 0, message: result.stderr || result.stdout || null });
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/docker/logs
router.post("/proxy/docker/logs", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { containerId, lines = 100, serverId } = req.body as { containerId?: string; lines?: number; serverId?: string };
  if (!containerId) {
    res.status(400).json({ error: "containerId is required" });
    return;
  }

  try {
    const result = await runSshCommand(creds, `docker logs --tail ${lines} ${containerId} 2>&1`, 20000);
    res.json({ logs: result.stdout + result.stderr, containerId });
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/docker/images
router.post("/proxy/docker/images", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const serverId = (req.body.serverId as string) || null;
  const cmd = `docker images --format '{"id":"{{.ID}}","repository":"{{.Repository}}","tag":"{{.Tag}}","size":"{{.Size}}","createdAt":"{{.CreatedAt}}"}' 2>&1`;

  try {
    const result = await runSshCommand(creds, cmd, 15000);
    const images = result.stdout
      .split("\n")
      .filter(l => l.startsWith("{"))
      .map(l => { try { return JSON.parse(l); } catch { return null; } })
      .filter(Boolean);
    res.json(images);
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/github/status
router.post("/proxy/github/status", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { path, serverId } = req.body as { path?: string; serverId?: string };
  if (!path) {
    res.status(400).json({ error: "path is required" });
    return;
  }

  const cmd = `cd ${JSON.stringify(path)} && git status --porcelain && echo "---BRANCH---" && git branch --show-current && echo "---AHEAD---" && git rev-list --count HEAD@{u}..HEAD 2>/dev/null || echo 0 && echo "---BEHIND---" && git rev-list --count HEAD..HEAD@{u} 2>/dev/null || echo 0`;

  try {
    const result = await runSshCommand(creds, cmd, 20000);
    const parts = result.stdout.split("---");
    const statusLines = (parts[0] || "").trim().split("\n").filter(Boolean);
    const branch = (parts[2] || "").trim() || "unknown";
    const ahead = parseInt((parts[4] || "0").trim(), 10) || 0;
    const behind = parseInt((parts[6] || "0").trim(), 10) || 0;

    const modified: string[] = [];
    const untracked: string[] = [];
    const staged: string[] = [];

    for (const line of statusLines) {
      const prefix = line.slice(0, 2);
      const file = line.slice(3);
      if (prefix[0] !== " " && prefix[0] !== "?") staged.push(file);
      if (prefix[1] === "M" || prefix[1] === "D") modified.push(file);
      if (prefix === "??") untracked.push(file);
    }

    await logAudit("git.status", serverId, path);
    res.json({ output: result.stdout, branch, modified, untracked, staged, ahead, behind });
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/github/clone
router.post("/proxy/github/clone", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { repoUrl, targetPath, branch, serverId } = req.body as { repoUrl?: string; targetPath?: string; branch?: string; serverId?: string };
  if (!repoUrl || !targetPath) {
    res.status(400).json({ error: "repoUrl and targetPath are required" });
    return;
  }

  const branchFlag = branch ? `-b ${branch}` : "";
  const cmd = `git clone ${branchFlag} ${JSON.stringify(repoUrl)} ${JSON.stringify(targetPath)} 2>&1`;

  try {
    const result = await runSshCommand(creds, cmd, 120000);
    await logAudit("git.clone", serverId, repoUrl);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/github/pull
router.post("/proxy/github/pull", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { path, serverId } = req.body as { path?: string; serverId?: string };
  if (!path) {
    res.status(400).json({ error: "path is required" });
    return;
  }

  try {
    const result = await runSshCommand(creds, `cd ${JSON.stringify(path)} && git pull 2>&1`, 60000);
    await logAudit("git.pull", serverId, path);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/github/commit
router.post("/proxy/github/commit", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { path, message, serverId } = req.body as { path?: string; message?: string; serverId?: string };
  if (!path || !message) {
    res.status(400).json({ error: "path and message are required" });
    return;
  }

  const cmd = `cd ${JSON.stringify(path)} && git add -A && git commit -m ${JSON.stringify(message)} 2>&1`;

  try {
    const result = await runSshCommand(creds, cmd, 30000);
    await logAudit("git.commit", serverId, message.slice(0, 100));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/github/push
router.post("/proxy/github/push", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { path, serverId } = req.body as { path?: string; serverId?: string };
  if (!path) {
    res.status(400).json({ error: "path is required" });
    return;
  }

  try {
    const result = await runSshCommand(creds, `cd ${JSON.stringify(path)} && git push 2>&1`, 60000);
    await logAudit("git.push", serverId, path);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/processes
router.post("/proxy/processes", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const cmd = `ps aux --sort=-%cpu | head -25 | tail -n +2 | awk '{printf "{\\\"pid\\\":\\\"%s\\\",\\\"user\\\":\\\"%s\\\",\\\"cpu\\\":\\\"%s\\\",\\\"memory\\\":\\\"%s\\\",\\\"status\\\":\\\"%s\\\",\\\"command\\\":\\\"%s\\\"}\n", $2, $1, $3, $4, $8, substr($0, index($0,$11))}' 2>&1`;

  try {
    const result = await runSshCommand(creds, cmd, 10000);
    const processes = result.stdout
      .split("\n")
      .filter(l => l.startsWith("{"))
      .map(l => {
        try {
          const p = JSON.parse(l);
          p.command = (p.command || "").slice(0, 60);
          return p;
        } catch { return null; }
      })
      .filter(Boolean);
    res.json(processes);
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/network
router.post("/proxy/network", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const script = `python3 -c "
import json, subprocess
ifaces = []
try:
  with open('/proc/net/dev') as f:
    lines = f.readlines()[2:]
  ips = {}
  try:
    r = subprocess.run(['ip', '-4', 'addr'], capture_output=True, text=True)
    for ln in r.stdout.split('\n'):
      ln = ln.strip()
      if ln.startswith('inet ') and 'lo' not in ln:
        parts = ln.split()
        ip = parts[1].split('/')[0]
        # get iface from next context - simple heuristic
        ips[len(ips)] = ip
  except: pass
  idx = 0
  total_rx = total_tx = 0
  for ln in lines:
    parts = ln.split(':')
    if len(parts) < 2: continue
    name = parts[0].strip()
    if name == 'lo': continue
    nums = parts[1].split()
    if len(nums) < 9: continue
    rx = int(nums[0]); tx = int(nums[8])
    total_rx += rx; total_tx += tx
    ifaces.append({'name': name, 'ipAddress': ips.get(idx, 'N/A'), 'rxBytes': rx, 'txBytes': tx})
    idx += 1
  print(json.dumps({'interfaces': ifaces, 'totalRx': total_rx, 'totalTx': total_tx}))
except Exception as e:
  print(json.dumps({'interfaces': [], 'totalRx': 0, 'totalTx': 0}))
" 2>&1`;

  try {
    const result = await runSshCommand(creds, script, 10000);
    const jsonLine = result.stdout.split("\n").find(l => l.startsWith("{"));
    if (!jsonLine) {
      res.json({ interfaces: [], totalRx: 0, totalTx: 0 });
      return;
    }
    res.json(JSON.parse(jsonLine));
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

// POST /api/proxy/logs
router.post("/proxy/logs", requireAuth, async (req, res): Promise<void> => {
  let creds: SshCredentials;
  try {
    creds = getSshCreds(req.body);
  } catch (err) {
    res.status(400).json({ error: String(err) });
    return;
  }

  const { source, lines = 100 } = req.body as { source?: string; lines?: number };
  if (!source) {
    res.status(400).json({ error: "source is required" });
    return;
  }

  const logCommands: Record<string, string> = {
    syslog: `tail -n ${lines} /var/log/syslog 2>/dev/null || tail -n ${lines} /var/log/messages 2>/dev/null || journalctl -n ${lines} --no-pager 2>/dev/null`,
    auth: `tail -n ${lines} /var/log/auth.log 2>/dev/null || journalctl -u ssh -n ${lines} --no-pager 2>/dev/null`,
    nginx: `tail -n ${lines} /var/log/nginx/access.log 2>/dev/null || echo "Nginx log not found"`,
    docker: `journalctl -u docker -n ${lines} --no-pager 2>/dev/null || docker system df 2>&1`,
    kern: `tail -n ${lines} /var/log/kern.log 2>/dev/null || journalctl -k -n ${lines} --no-pager 2>/dev/null`,
  };

  const cmd = logCommands[source];
  if (!cmd) {
    res.status(400).json({ error: "Invalid log source" });
    return;
  }

  try {
    const result = await runSshCommand(creds, cmd, 20000);
    const logLines = (result.stdout || result.stderr).split("\n").filter(Boolean);
    res.json({ lines: logLines, source });
  } catch (err) {
    res.status(500).json({ error: `SSH error: ${String(err)}` });
  }
});

export default router;
