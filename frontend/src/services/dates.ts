import { createContext, useContext } from "react"
import type { Settings } from "../types"

export const DateFormatContext = createContext<Settings["dateFormat"]>("fr")

export function useDateFormat() {
  const format = useContext(DateFormatContext)
  return (date: string) =>
    format === "iso"
      ? date
      : new Date(date).toLocaleDateString("fr-FR", { timeZone: "UTC" })
}
