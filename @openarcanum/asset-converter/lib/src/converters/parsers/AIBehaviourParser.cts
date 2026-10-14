import readerHelper = require('../../helpers/ReaderHelper.cjs');
import AIBehaviour = require('../../classes/AIBehaviour.cjs');

//* ************
// GENERATORS
//* ************

export = {
  parseAI: function (file: string, inputFolder: string) {
    const data = readerHelper.readFile(inputFolder + file + '.mes');
    if (data === null) {
      return null;
    }
    return parseAIs(readerHelper.readRecords(inputFolder + file + '.mes'));
  },
  parseRecords: parseAIs,
};

function parseAIs(records: import("../../classes/Record.cjs")[]) {
  const ai_params = parseAIBehaviours(records);
  return {ai_params};
}

// **********************
//  ai_params
// **********************

function parseAIBehaviours(records: import("../../classes/Record.cjs")[]) {
  const aiStatsObjects: AIBehaviour[] = [];
  const identities = new Set<number>();
  records.forEach((record) => {
    if (identities.has(record.key)) throw new Error(`Duplicate AI packet ${record.key}`);
    identities.add(record.key);
    const AIStats = parseAIStatsFromRecord(record);
    aiStatsObjects.push(new AIBehaviour(AIStats, record.key, record.comment))
  });
  return aiStatsObjects;
}


// **********************
// HELPERS
// **********************

function parseAIStatsFromRecord(record: import("../../classes/Record.cjs")) {
  const tokens = record.value.trim().split(/\s+/);
  if (tokens.length !== 17 || tokens.some(token => !/^[+-]?\d+$/.test(token))) {
    throw new Error(`AI packet ${record.key} requires exactly 17 signed integer fields`);
  }
  return tokens.map(Number);
}
