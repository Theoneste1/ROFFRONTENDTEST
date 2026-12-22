import { useQuery } from "@tanstack/react-query";
import { publicCampListApi } from "../api/public-camp-list";

/** The public December Camp list (owner 2026-12-22); re-read every minute. */
export const usePublicCampList = (year: number) =>
  useQuery({ queryKey: ["public-camp-list", year], queryFn: () => publicCampListApi.list(year), refetchInterval: 60_000 });
