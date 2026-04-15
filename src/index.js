/**
 * lark-accounting
 * 飞书多维表格家庭财务账本 CLI
 */
module.exports = {
  createBase: require('./commands/create-base'),
  record: require('./commands/record'),
  query: require('./commands/query'),
  analyze: require('./commands/analyze'),
};
