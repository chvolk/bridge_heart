import { sinsMap, sinsExamples, sinsRebuild } from "./sinsMap.js";
import { githubCI } from "./github.js";
import { stateProbe } from "./stateProbe.js";
import { functionProbe } from "./functionProbe.js";
import { modText, modArchive, modPackage } from "./modArchives.js";
import { modCheck, modIni } from "./mods.js";
import { sqliteInspect } from "./sqlite.js";
import { browserProbe } from "./browserProbe.js";
import { networkInfo, healthTool } from "./network.js";
import { gitInspect, gitRecord, gitBranch } from "./git.js";
import { repositoryMap, fileInfo } from "./repository.js";
import { calculateTool } from "./calculate.js";
import { rangeEditTool, batchEditTool, multiEditTool, patchTool } from "./files.js";
import { diagnosticsTool, diffTool, todoTool } from "./workflow.js";
import type { Tool } from "./types.js";
import { shellTool } from "./shell.js";
import { fileReadTool } from "./fileRead.js";
import { fileWriteTool } from "./fileWrite.js";
import { fileEditTool } from "./fileEdit.js";
import { globTool } from "./glob.js";
import { grepTool } from "./grep.js";
import { webFetchTool } from "./webFetch.js";
import { extractTool } from "./extract.js";
import { frameworkProbe } from "./framework.js";

export const allTools: Tool[] = [
  shellTool,
  browserProbe,
  stateProbe,
  functionProbe,
  sqliteInspect,
  modCheck,
  modIni,
  modText,
  modArchive,
  sinsMap,
  sinsExamples,
  sinsRebuild,
  modPackage,
  calculateTool,
  fileReadTool,
  fileWriteTool,
  fileEditTool,
  globTool,
  repositoryMap,
  fileInfo,
  grepTool,
  webFetchTool,
  extractTool,
  frameworkProbe,
  networkInfo,
  healthTool,
  rangeEditTool,
  batchEditTool,
  multiEditTool,
  patchTool,
  todoTool,
  diffTool,
  gitInspect,
  githubCI,
  gitRecord,
  gitBranch,
  diagnosticsTool,
];
