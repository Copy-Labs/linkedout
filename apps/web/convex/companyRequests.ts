import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { assertAdminSession } from "./lib/auth";
import { adminArgs } from "./lib/validators";

/** A request for coverage. No email or identity is collected. */
export const create = mutation({
  args: {
    name: v.string(),
    reason: v.optional(v.string()),
    token: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.runMutation(internal.tokens.consume, { token: args.token });
    const name = args.name.trim();
    if (name.length < 2 || name.length > 120) {
      throw new Error("Enter a company name between 2 and 120 characters.");
    }
    return await ctx.db.insert("companyRequests", {
      name,
      reason: args.reason?.trim().slice(0, 500) || undefined,
      status: "open",
    });
  },
});

export const pending = query({
  args: adminArgs,
  handler: async (ctx, args) => {
    await assertAdminSession(args.adminToken);
    return await ctx.db
      .query("companyRequests")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .order("desc")
      .take(100);
  },
});

export const resolve = mutation({
  args: {
    ...adminArgs,
    requestId: v.id("companyRequests"),
    resolution: v.union(v.literal("added"), v.literal("dismissed")),
  },
  handler: async (ctx, args) => {
    await assertAdminSession(args.adminToken);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new Error("Request not found.");
    await ctx.db.patch(args.requestId, { status: args.resolution });
    await ctx.db.insert("auditLog", {
      action: "company_request_resolved",
      targetId: args.requestId,
      reason: `${request.name}: ${args.resolution}`,
      createdAt: Date.now(),
    });
  },
});
