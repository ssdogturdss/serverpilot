import colors from "@/constants/colors";

/**
 * Returns the color theme. Both light and dark use the same dark navy theme
 * for branding consistency — so this is always the dark theme.
 */
export function useColors() {
  return colors.dark;
}
