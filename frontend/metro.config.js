const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Share only the public category manifest; backend env files stay outside this root.
config.watchFolders = [path.resolve(__dirname, '../backend/app/config')];
module.exports = config;
