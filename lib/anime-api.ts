import type { Input } from "@/lib/db";

export type AnimeMutation =
  | { operation: "insert"; rows: (Input & { is_public: boolean })[] }
  | { operation: "update"; id: string; values: Partial<Input> }
  | { operation: "set-public"; isPublic: boolean }
  | { operation: "delete"; id: string };
