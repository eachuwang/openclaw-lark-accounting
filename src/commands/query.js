/**
 * query 命令：账单查询
 */
const chalk = require('chalk');
const ora = require('ora');
const { table } = require('table');
const LarkAPI = require('../utils/lark-api');
const { formatCurrency } = require('../utils/config');

async function query(options) {
  const api = new LarkAPI(options);
  const spinner = ora('正在查询...').start();

  try {
    // 获取流水账表
    const tables = await api.listTables();
    const ledgerTable = tables.data?.items?.find(t => t.table_name === '流水账表');
    if (!ledgerTable) {
      spinner.fail('未找到流水账表');
      return;
    }

    // 查询所有记录
    const result = await api.listRecords(ledgerTable.table_id, { limit: 500 });
    let records = result.data?.data || [];

    // 客户端筛选
    if (options.period) {
      records = filterByPeriod(records, options.period);
    }
    if (options.type) {
      records = records.filter(r => (r[5] || '').toString().includes(options.type));
    }
    if (options.category) {
      records = records.filter(r => (r[4] || '').toString().includes(options.category));
    }

    spinner.succeed(`查询到 ${records.length} 条记录\n`);

    // 输出
    if (options.output === 'json') {
      console.log(JSON.stringify(records, null, 2));
      return;
    }

    // 表格输出
    // r[0]: 日期, r[1]: 实际现金流, r[2]: 备注, r[4]: 二级分类, r[5]: 收支类型, r[8]: 金额, r[9]: 付款账户
    const headers = [['日期', '收支', '金额', '二级分类', '备注']];
    const rows = records.map(r => [
      r[0] ? r[0].split(' ')[0] : '-',
      (r[5] || '').toString(),
      r[1] ? formatCurrency(Math.abs(parseFloat(r[1]))) : '¥0.00',
      (r[4] || '').toString(),
      r[2] || '-',
    ]);

    console.log(table(headers.concat(rows)));

    // 汇总（使用实际现金流 r[1]，正为收入负为支出）
    const income = records.filter(r => parseFloat(r[1] || 0) > 0).reduce((sum, r) => sum + parseFloat(r[1]), 0);
    const expense = Math.abs(records.filter(r => parseFloat(r[1] || 0) < 0).reduce((sum, r) => sum + parseFloat(r[1]), 0));

    console.log(chalk.blue('\n汇总:'));
    console.log('  收入: ' + chalk.green(formatCurrency(income)));
    console.log('  支出: ' + chalk.red(formatCurrency(expense)));
    const balance = income - expense;
    const balColor = balance >= 0 ? chalk.green : chalk.red;
    console.log('  结余: ' + balColor(formatCurrency(balance)));

  } catch (e) {
    spinner.fail('查询失败');
    console.error(chalk.red(e.message));
  }
}

function filterByPeriod(records, period) {
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthStr = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, '0')}`;

  return records.filter(r => {
    if (!r[0]) return false;
    const dateStr = r[0].substring(0, 7); // "YYYY-MM"
    switch (period) {
      case 'today':
        return r[0].startsWith(currentMonthStr + '-' + String(now.getDate()).padStart(2, '0'));
      case 'thismonth':
        return r[0].startsWith(currentMonthStr);
      case 'lastmonth':
        return r[0].startsWith(lastMonthStr);
      default:
        return true;
    }
  });
}

module.exports = query;
