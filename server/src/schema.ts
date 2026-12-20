// The registry has unique TypeScript names as well as unique SQLite names.
export {
  readings as tarotReadings,
  followups as tarotFollowups,
  cardMeaningCache as tarotCardMeaningCache,
  dailyDraws as tarotDailyDraws,
  customSpreads as tarotCustomSpreads,
} from "./domains/tarot/schema";
export { readings as liuyaoReadings } from "./domains/liuyao/schema";
export { profiles as qizhengProfiles } from "./domains/qizheng/schema";
