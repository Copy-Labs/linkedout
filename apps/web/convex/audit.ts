import { query } from "./_generated/server";
import { assertAdminSession } from "./lib/auth";
import { adminArgs } from "./lib/validators";

/** Content-free record of privileged actions, newest first. */
export const list = query({
  args: adminArgs,
  handler: async (ctx, args) => {
    await assertAdminSession(args.adminToken);
    return await ctx.db
      .query("auditLog")
      .withIndex("by_created")
      .order("desc")
      .take(50);
  },
});
