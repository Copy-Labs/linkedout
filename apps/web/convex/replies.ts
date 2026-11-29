import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { assertAdminSession } from "./lib/auth";
import { adminArgs } from "./lib/validators";

/** A company's factual response to a story. No email or identity is stored. */
export const submit = mutation({
  args: {
    storyId: v.id("stories"),
    claimant: v.string(),
    body: v.string(),
    token: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.runMutation(internal.tokens.consume, { token: args.token });

    const story = await ctx.db.get(args.storyId);
    if (!story || story.status !== "approved") {
      throw new Error("Story not found.");
    }

    const claimant = args.claimant.trim();
    const body = args.body.trim();
    if (claimant.length < 2 || claimant.length > 120) {
      throw new Error("Enter a company name between 2 and 120 characters.");
    }
    if (body.length < 20 || body.length > 1000) {
      throw new Error("Write a response between 20 and 1000 characters.");
    }

    return await ctx.db.insert("companyReplies", {
      storyId: args.storyId,
      claimant,
      body,
      status: "pending",
    });
  },
});

/** The approved response shown publicly, if any. */
export const forStory = query({
  args: { storyId: v.id("stories") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("companyReplies")
      .withIndex("by_story_status", (q) =>
        q.eq("storyId", args.storyId).eq("status", "approved"),
      )
      .first();
  },
});

export const review = mutation({
  args: {
    ...adminArgs,
    replyId: v.id("companyReplies"),
    verdict: v.union(v.literal("approved"), v.literal("rejected")),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertAdminSession(args.adminToken);
    const reply = await ctx.db.get(args.replyId);
    if (!reply) throw new Error("Reply not found.");

    await ctx.db.patch(args.replyId, { status: args.verdict });
    if (args.verdict === "approved") {
      await ctx.db.patch(reply.storyId, { disputed: true });
    }
    await ctx.db.insert("auditLog", {
      action: "company_reply_reviewed",
      targetId: args.replyId,
      reason: `${args.verdict}: ${args.reason ?? "no reason given"}`.slice(0, 500),
      createdAt: Date.now(),
    });
  },
});
