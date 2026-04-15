#!/usr/bin/env node

const { Command } = require('commander');
const chalk = require('chalk');
const createBase = require('../src/commands/create-base');
const record = require('../src/commands/record');
const query = require('../src/commands/query');
const analyze = require('../src/commands/analyze');

const program = new Command();

program
  .name('lark-accounting')
  .description('飞书多维表格家庭财务账本 CLI')
  .version('1.0.0');

program
  .command('create-base')
  .description('从零创建完整的家庭财务账本（5张表 + 仪表盘）')
  .option('--token <token>', '飞书 Base Token，不填则读取 LARK_BASE_TOKEN 环境变量')
  .action(createBase);

program
  .command('record')
  .description('智能记账：解析自然语言描述 → 确认 → 录入')
  .option('--token <token>', '飞书 Base Token')
  .option('--date <date>', '日期，格式 YYYY-MM-DD，默认为今天')
  .option('--amount <amount>', '金额')
  .option('--type <type>', '收支类型：支出/收入/转账')
  .option('--category <category>', '二级分类')
  .option('--account <account>', '付款账户名称')
  .option('--note <note>', '备注')
  .option('--interactive', '交互式输入模式')
  .action(record);

program
  .command('query')
  .description('账单查询：按时间/分类/账户等多维度查询流水')
  .option('--token <token>', '飞书 Base Token')
  .option('--period <period>', '时间范围：today/yesterday/thisweek/thismonth/lastmonth/last3m/last6m/lasty')
  .option('--type <type>', '收支类型：支出/收入')
  .option('--category <category>', '二级分类')
  .option('--account <account>', '账户名称（模糊匹配）')
  .option('--output <format>', '输出格式：table/json，默认为 table')
  .action(query);

program
  .command('analyze')
  .description('财务分析：收支诊断/资产负债/负债健康/投资健康 + 优化建议')
  .option('--token <token>', '飞书 Base Token')
  .option('--period <period>', '分析周期，默认为本月')
  .action(analyze);

program.parse(process.argv);

if (!process.argv.slice(2).length) {
  program.outputHelp();
}
