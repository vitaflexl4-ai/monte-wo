const path = require('node:path');
const {getDefaultConfig} = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// Native and backend share the workout contract AND the one Strength Index engine (server/strength/engine.js);
// official awards use only that engine; the separate local preview cannot grant an award.
config.watchFolders = [...(config.watchFolders || []), path.resolve(__dirname, '../../shared'), path.resolve(__dirname, '../../server/strength'), path.resolve(__dirname, '../../content/strength/proposals')];
module.exports = config;
