import { createContext, useContext } from "react";

export const EditModeContext = createContext(true);

export function useEditMode(): boolean {
  return useContext(EditModeContext);
}
