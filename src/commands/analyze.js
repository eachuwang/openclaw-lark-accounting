/**
 * analyze 命令：财务分析
 */
const chalk = require('chalk');
const ora = require('ora');
const LarkAPI = require('../utils/lark-api');
const { formatCurrency } = require('../utils/config');

async function analyze(options) {
  const spinner = ora('正在分析财务数据...').start();

  try {
    const api = new LarkAPI(options);

    // 获取所有表
    const tables = await api.listTables();
    const getTable = (name) => tables.data?.items?.find(t => t.table_name === name);

    const ledgerTable = getTable('流水账表');
    const accountTable = getTable('账户管理表');
    const debtTable = getTable('负债台账表');
    const investTable = getTable('投资台账表');

    // 并行拉数据
    const [ledgerRecords, accountRecords, debtRecords, investRecords] = await Promise.all([
      ledgerTable ? api.listRecords(ledgerTable.table_id, { limit: 500 }) : { data: { data: [] } },
      accountTable ? api.listRecords(accountTable.table_id) : { data: { data: [] } },
      debtTable ? api.listRecords(debtTable.table_id) : { data: { data: [] } },
      investTable ? api.listRecords(investTable.table_id) : { data: { data: [] } },
    ]);

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const thisMonthRecords = (ledgerRecords.data?.data || []).filter(r => {
      if (!r[0]) return false;
      return r[0].startsWith(currentMonthStr);
    });

    // 使用实际现金流字段（r[1]），已经是带符号的值：收入为正，支出为负
    const netSavings = thisMonthRecords.reduce((s, r) => s + parseFloat(r[1] || 0), 0);
    const income = thisMonthRecords.filter(r => parseFloat(r[1] || 0) > 0).reduce((s, r) => s + parseFloat(r[1]), 0);
    const expense = Math.abs(thisMonthRecords.filter(r => parseFloat(r[1] || 0) < 0).reduce((s, r) => s + parseFloat(r[1]), 0));
    const savingsRate = income > 0 ? (netSavings / income * 100) : 0;

    // 支出结构（按一级分类 r[11]）
    const survivalExpense = thisMonthRecords.filter(r => (r[11] || '').toString() === '生存开支').reduce((s, r) => s + Math.abs(parseFloat(r[1] || 0)), 0);
    const fixedExpense = thisMonthRecords.filter(r => (r[11] || '').toString() === '固定开支').reduce((s, r) => s + Math.abs(parseFloat(r[1] || 0)), 0);
    const flexExpense = thisMonthRecords.filter(r => (r[11] || '').toString() === '弹性消费').reduce((s, r) => s + Math.abs(parseFloat(r[1] || 0)), 0);

    // 资产负债
    const totalAssets = (accountRecords.data?.data || []).reduce((s, r) => s + parseFloat(r[3] || 0), 0);
    const totalDebts = (debtRecords.data?.data || []).reduce((s, r) => s + parseFloat(r[9] || 0), 0); // 剩余本金字段
    const totalInvest = (investRecords.data?.data || []).reduce((s, r) => s + parseFloat(r[5] || 0), 0); // 当前市值
    const netAssets = totalAssets + totalInvest - totalDebts;

    // 投资
    const investProfit = (investRecords.data?.data || []).reduce((s, r) => s + parseFloat(r[2] || 0), 0); // 浮动盈亏

    // 诊断
    const suggestions = [];
    const savingsHealth = savingsRate > 30 ? '✅ 优秀' : savingsRate > 10 ? '💡 一般' : '⚠️ 偏低';
    if (savingsRate > 30) suggestions.push('✅ 储蓄率优秀，继续保持');
    else if (savingsRate > 10) suggestions.push('💡 储蓄率有提升空间，可减少弹性消费');
    else suggestions.push('⚠️ 储蓄率偏低，建议控制非必要支出');

    if (flexExpense > expense * 0.3) suggestions.push('⚠️ 弹性消费占比过高（>' + (flexExpense/expense*100).toFixed(0) + '%），建议优化');
    if (totalDebts > 0) {
      const debtRatio = totalDebts / (totalAssets + totalInvest) * 100;
      if (debtRatio > 50) suggestions.push('⚠️ 资产负债率偏高（>' + debtRatio.toFixed(0) + '%）');
      else suggestions.push('💡 资产负债率处于合理范围');
    }
    if (netAssets < 0) suggestions.push('⚠️ 净资产为负，主要受房贷/车贷影响，注意现金流管理');

    const monthName = `${now.getFullYear()}年${now.getMonth() + 1}月`;

    spinner.succeed();

    // 输出报告
    console.log(chalk.bold(`\n📊 财务分析报告（${monthName}）\n`));
    console.log(chalk.gray('━'.repeat(50)));

    console.log(chalk.bold('\n💰 收支健康诊断'));
    console.log('  本月收入：' + chalk.green(formatCurrency(income)));
    console.log('  本月支出：' + chalk.red(formatCurrency(expense)));
    const savingsColor = netSavings >= 0 ? chalk.green : chalk.red;
    console.log('  本月净储蓄：' + savingsColor(formatCurrency(netSavings)));
    console.log(`  储蓄率：${savingsRate.toFixed(1)}% ${savingsHealth}\n`);

    if (expense > 0) {
      console.log(`  支出结构：`);
      if (survivalExpense > 0) console.log(`    - 生存开支：${formatCurrency(survivalExpense)}（${(survivalExpense/expense*100).toFixed(1)}%）`);
      if (fixedExpense > 0) console.log(`    - 固定开支：${formatCurrency(fixedExpense)}（${(fixedExpense/expense*100).toFixed(1)}%）`);
      if (flexExpense > 0) console.log(`    - 弹性消费：${formatCurrency(flexExpense)}（${(flexExpense/expense*100).toFixed(1)}%）`);
    }

    console.log(chalk.gray('\n━'.repeat(50)));
    console.log(chalk.bold('\n🏦 资产负债诊断'));
    console.log(`  总资产：${formatCurrency(totalAssets)}`);
    console.log(`  投资资产：${formatCurrency(totalInvest)}`);
    console.log('  总负债：' + chalk.red(formatCurrency(totalDebts)));
    const assetsColor = netAssets >= 0 ? chalk.green : chalk.red;
    console.log('  净资产：' + assetsColor(formatCurrency(netAssets)) + '\n');

    if (totalDebts > 0) {
      console.log('  负债明细：');
      (debtRecords.data?.data || []).forEach(d => {
        if (parseFloat(d[9]) > 0) {
          console.log(`    - ${d[0]}：剩余 ${formatCurrency(d[9])} | ${d[10] || '-'}%`);
        }
      });
    }

    if (totalInvest > 0) {
      console.log(chalk.gray('\n━'.repeat(50)));
      console.log(chalk.bold('\n📈 投资健康诊断'));
      const investReturn = totalInvest > 0 ? (investProfit / totalInvest * 100) : 0;
      const health = investReturn > 2 ? '✅' : investReturn > 0 ? '💡' : '⚠️';
      console.log(`  总投资：${formatCurrency(totalInvest)}`);
      const profitColor = investProfit >= 0 ? chalk.green : chalk.red;
      console.log('  浮动盈亏：' + profitColor(formatCurrency(investProfit)));
      console.log(`  收益率：${investReturn.toFixed(2)}% ${health}`);
    }

    console.log(chalk.gray('\n━'.repeat(50)));
    console.log(chalk.bold('\n💡 优化建议\n'));
    suggestions.forEach(s => console.log('  ' + s));

    console.log(chalk.gray('\n' + '━'.repeat(50) + '\n'));

  } catch (e) {
    spinner.fail('分析失败');
    console.error(chalk.red(e.message));
  }
}

module.exports = analyze;
