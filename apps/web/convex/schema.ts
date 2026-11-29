import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  moderationProvider,
  moderationStatus,
  moderationVerdict,
  reportReason,
  reportStatus,
} from "./lib/validators";

export default defineSchema({
  companies: defineTable({
    name: v.string(),
    normalizedName: v.string(),
    slug: v.string(),
    industry: v.optional(v.string()),
    location: v.optional(v.string()),
  })
    .index("by_slug", ["slug"])
    .index("by_normalized", ["normalizedName"])
    .searchIndex("search_name", {
      searchField: "name",
      filterFields: ["industry", "location"],
    }),

  companyAliases: defineTable({
    alias: v.string(),
    companyId: v.id("companies"),
  })
    .index("by_alias", ["alias"])
    .index("by_company", ["companyId"]),

  tagDefinitions: defineTable({
    key: v.string(),
    label: v.string(),
    description: v.string(),
    weight: v.number(),
    category: v.string(),
    credibility: v.optional(v.union(v.literal("fact"), v.literal("subjective"))),
  }).index("by_key", ["key"]),

  stories: defineTable({
    companyName: v.string(),
    companyId: v.id("companies"),
    companySlug: v.optional(v.string()),
    title: v.string(),
    body: v.string(),
    tags: v.array(v.string()),
    status: moderationStatus,
    flags: v.array(v.string()),
    meTooCount: v.number(),
    disputed: v.optional(v.boolean()),
    duplicateOf: v.optional(v.id("stories")),
  })
    .index("by_company_status", ["companyId", "status"])
    .index("by_status", ["status"])
    .searchIndex("search_body", {
      searchField: "body",
      filterFields: ["companyId", "status"],
    }),

  companyReplies: defineTable({
    storyId: v.id("stories"),
    claimant: v.string(),
    body: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("approved"),
      v.literal("rejected"),
    ),
  })
    .index("by_story_status", ["storyId", "status"])
    .index("by_status", ["status"]),

  moderationResults: defineTable({
    storyId: v.id("stories"),
    provider: moderationProvider,
    verdict: moderationVerdict,
    reasons: v.array(v.string()),
    score: v.optional(v.number()),
  }).index("by_story", ["storyId"]),

  reactions: defineTable({
    storyId: v.id("stories"),
    tokenHash: v.string(),
  })
    .index("by_story", ["storyId"])
    .index("by_story_token", ["storyId", "tokenHash"]),

  reports: defineTable({
    storyId: v.id("stories"),
    reason: reportReason,
    detail: v.optional(v.string()),
    status: reportStatus,
  })
    .index("by_status", ["status"])
    .index("by_story", ["storyId"]),

  submissionTokens: defineTable({
    tokenHash: v.string(),
    expiresAt: v.number(),
    usedAt: v.optional(v.number()),
  })
    .index("by_token", ["tokenHash"])
    .index("by_expires", ["expiresAt"]),

  // Denormalized counters so scorecards never scan the full stories table.
  companyStats: defineTable({
    companyId: v.id("companies"),
    total: v.number(),
    weightedTotal: v.number(),
    factTotal: v.optional(v.number()),
    subjectiveTotal: v.optional(v.number()),
    tagCounts: v.record(v.string(), v.number()),
    meToo: v.number(),
    lastReportAt: v.optional(v.number()),
  }).index("by_company", ["companyId"]),

  companyScoreHistory: defineTable({
    companyId: v.id("companies"),
    total: v.number(),
    toxicityIndex: v.number(),
    factTotal: v.number(),
    subjectiveTotal: v.number(),
    recordedAt: v.number(),
  })
    .index("by_company", ["companyId"])
    .index("by_recorded", ["recordedAt"]),

  platformStats: defineTable({
    key: v.string(),
    stories: v.number(),
    companies: v.number(),
    meToo: v.number(),
  }).index("by_key", ["key"]),

  // Content-free record of privileged actions.
  companyRequests: defineTable({
    name: v.string(),
    reason: v.optional(v.string()),
    status: v.union(
      v.literal("open"),
      v.literal("added"),
      v.literal("dismissed"),
    ),
  }).index("by_status", ["status"]),

  auditLog: defineTable({
    action: v.union(
      v.literal("moderation_override"),
      v.literal("report_resolved"),
      v.literal("story_erased"),
      v.literal("stats_rebuilt"),
      v.literal("empty_companies_deleted"),
      v.literal("companies_merged"),
      v.literal("company_alias_added"),
      v.literal("company_reply_reviewed"),
      v.literal("story_marked_duplicate"),
      v.literal("story_duplicate_restored"),
      v.literal("company_request_resolved"),
    ),
    targetId: v.string(),
    reason: v.string(),
    createdAt: v.number(),
  }).index("by_created", ["createdAt"]),
});
