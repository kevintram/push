/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as cards from "../cards.js";
import type * as collectionItems from "../collectionItems.js";
import type * as collections from "../collections.js";
import type * as due from "../due.js";
import type * as functions from "../functions.js";
import type * as migrations from "../migrations.js";
import type * as model_account from "../model/account.js";
import type * as model_auth from "../model/auth.js";
import type * as model_cards from "../model/cards.js";
import type * as model_collectionItems from "../model/collectionItems.js";
import type * as model_collectionRemoval from "../model/collectionRemoval.js";
import type * as model_collections from "../model/collections.js";
import type * as model_due from "../model/due.js";
import type * as model_reps from "../model/reps.js";
import type * as model_sectionConversion from "../model/sectionConversion.js";
import type * as model_sections from "../model/sections.js";
import type * as model_srs_replay from "../model/srs/replay.js";
import type * as reps from "../reps.js";
import type * as sections from "../sections.js";
import type * as utils_assertNonNull from "../utils/assertNonNull.js";
import type * as utils_errors from "../utils/errors.js";
import type * as validators_cards from "../validators/cards.js";
import type * as validators_collections from "../validators/collections.js";
import type * as validators_due from "../validators/due.js";
import type * as validators_repRatings from "../validators/repRatings.js";
import type * as validators_reps from "../validators/reps.js";
import type * as validators_sections from "../validators/sections.js";
import type * as viewer from "../viewer.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  cards: typeof cards;
  collectionItems: typeof collectionItems;
  collections: typeof collections;
  due: typeof due;
  functions: typeof functions;
  migrations: typeof migrations;
  "model/account": typeof model_account;
  "model/auth": typeof model_auth;
  "model/cards": typeof model_cards;
  "model/collectionItems": typeof model_collectionItems;
  "model/collectionRemoval": typeof model_collectionRemoval;
  "model/collections": typeof model_collections;
  "model/due": typeof model_due;
  "model/reps": typeof model_reps;
  "model/sectionConversion": typeof model_sectionConversion;
  "model/sections": typeof model_sections;
  "model/srs/replay": typeof model_srs_replay;
  reps: typeof reps;
  sections: typeof sections;
  "utils/assertNonNull": typeof utils_assertNonNull;
  "utils/errors": typeof utils_errors;
  "validators/cards": typeof validators_cards;
  "validators/collections": typeof validators_collections;
  "validators/due": typeof validators_due;
  "validators/repRatings": typeof validators_repRatings;
  "validators/reps": typeof validators_reps;
  "validators/sections": typeof validators_sections;
  viewer: typeof viewer;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
