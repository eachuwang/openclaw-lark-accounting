/**
 * record 命令：智能记账
 * 支持交互式和参数式两种模式
 */
const chalk = require('chalk');
const inquirer = require('inquirer');
const ora = require('ora');
const LarkAPI = require('../utils/lark-api');
const { formatDate } = require('../utils/config');

// 二级分类关键词映射
const CATEGORY_KEYWORDS = {
  '餐饮': ['吃', '饭', '面', '火锅', '奶茶', '咖啡', '外卖', '餐厅', '午餐', '晚餐', '牛肉面', '香蕉'],
  '交通': ['打车', '油费', '地铁', '公交', '停车', '通勤', '开车'],
  '日用': ['超市', '日用品', '快递', '网购'],
  '通讯': ['话费', '流量'],
  '医疗': ['医院', '药店', '看病'],
  '教育': ['学费', '培训', '书', '学习'],
  '服饰': ['衣服', '鞋子', '包', '购物'],
  '娱乐': ['电影', '游戏', '娱乐', '休闲'],
  '旅行': ['旅游', '酒店', '机票'],
  '礼品': ['礼物', '红包'],
  '工资': ['工资', '奖金', '收入'],
  '理财': ['理财', '利息', '投资收益'],
};

// 收支类型关键词
const TYPE_KEYWORDS = {
  '支出': ['花了', '买了', '吃了', '付了', '消费', '支出', '花', '买'],
  '收入': ['赚了', '收到', '发了', '到账', '收入', '工资', '奖金'],
  '转账': ['转了', '转账'],
};

// 日期关键词
function parseDate(text) {
  const today = new Date();
  if (text.includes('今天')) return formatDate(today);
  if (text.includes('昨天')) {
    const d = new Date(today);
    d.setDate(d.getDate() - 1);
    return formatDate(d);
  }
  if (text.includes('前天')) {
    const d = new Date(today);
    d.setDate(d.getDate() - 2);
    return formatDate(d);
  }
  // 尝试解析 YYYY-MM-DD 格式
  const match = text.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`;
  }
  return formatDate(today);
}

// 解析金额
function parseAmount(text) {
  const match = text.match(/(\d+\.?\d*)/);
  return match ? parseFloat(match[1]) : null;
}

// 解析收支类型
function parseType(text) {
  for (const [type, keywords] of Object.entries(TYPE_KEYWORDS)) {
    if (keywords.some(k => text.includes(k))) return type;
  }
  return '支出'; // 默认支出
}

// 解析二级分类
function parseCategory(text) {
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some(k => text.includes(k))) return category;
  }
  return '其他';
}

// 总结备注
function summarizeNote(text, category) {
  // 简单规则：从原文提取主要动作
  const cleaned = text.replace(/\d+/g, '').replace(/花了|买了|吃了|用了|元|块/g, '').trim();
  return cleaned ? `${category}：${cleaned}` : category;
}

async function getAccounts(api) {
  const spinner = ora('正在获取账户列表...').start();
  try {
    // 获取账户管理表 ID
    const tables = await api.listTables();
    const accountTable = tables.data?.items?.find(t => t.table_name === '账户管理表');
    if (!accountTable) {
      spinner.fail('未找到账户管理表');
      return [];
    }
    const records = await api.listRecords(accountTable.table_id);
    spinner.succeed(`获取到 ${records.data?.items?.length || 0} 个账户`);
    return records.data?.items || [];
  } catch (e) {
    spinner.fail('获取账户失败');
    return [];
  }
}

async function record(options) {
  // 交互式模式
  if (options.interactive || !options.amount) {
    const answers = await inquirer.prompt([
      { type: 'input', name: 'date', message: '日期 (YYYY-MM-DD, 默认今天):', default: new Date().toISOString().split('T')[0] },
      { type: 'list', name: 'type', message: '收支类型:', choices: ['支出', '收入', '转账'] },
      { type: 'input', name: 'amount', message: '金额 (元):', validate: v => !!v || '请输入金额' },
      { type: 'input', name: 'category', message: '二级分类:', default: '其他' },
      { type: 'input', name: 'account', message: '付款账户名称:' },
      { type: 'input', name: 'note', message: '备注 (选填):' },
    ]);
    options = { ...options, ...answers };
  }

  // 解析用户输入
  if (options._ && options._.length > 0) {
    const text = options._.join(' ');
    options.date = options.date || parseDate(text);
    options.amount = options.amount || parseAmount(text);
    options.type = options.type || parseType(text);
    options.category = options.category || parseCategory(text);
    options.note = options.note || summarizeNote(text, options.category);
  }

  // 参数校验
  if (!options.amount || !options.account) {
    console.error(chalk.red('❌ 参数不足，需要：金额和账户名称'));
    console.log(chalk.yellow('\n用法:'));
    console.log('  lark-accounting record --amount 15 --account 招行卡 --category 餐饮');
    console.log('  lark-accounting record --interactive');
    return;
  }

  const api = new LarkAPI(options);
  const spinner = ora('正在记账...').start();

  try {
    // 获取账户管理表
    const tables = await api.listTables();
    const accountTable = tables.data?.items?.find(t => t.table_name === '账户管理表');
    const ledgerTable = tables.data?.items?.find(t => t.table_name === '流水账表');

    if (!accountTable || !ledgerTable) {
      spinner.fail('未找到账户管理表或流水账表');
      return;
    }

    // 查询账户列表，模糊匹配
    // fields: ['ID', '是否算净资产', '初始余额', '账户持有人', '账户名称']
    // data: [[...values...]], record_id_list: ['recxxx', ...]
    const accounts = await api.listRecords(accountTable.table_id);
    const accountNameIdx = accounts.data?.fields?.indexOf('账户名称');
    const allAccountData = accounts.data?.data || [];
    const allRecordIds = accounts.data?.record_id_list || [];

    let matchedIndex = -1;
    if (accountNameIdx >= 0) {
      const search = options.account.trim();
      matchedIndex = allAccountData.findIndex(a => {
        const name = a[accountNameIdx]?.toString() || '';
        // 前缀匹配（如"招行"匹配"招行储蓄卡"）或包含匹配（如"储蓄卡"匹配"招行储蓄卡"）
        return name.startsWith(search) || name.includes(search) ||
          name.replace(/\([^)]*\)/, '').trim().includes(search); // 去掉括号内容后再匹配
      });
    }

    if (matchedIndex < 0) {
      spinner.fail(`未找到账户: ${options.account}`);
      console.log(chalk.yellow('\n可用的账户:'));
      allAccountData.forEach(a => console.log(`  - ${a[accountNameIdx]}`));
      return;
    }

    const accountRecordId = allRecordIds[matchedIndex];

    // 构建记录数据
    const recordData = {
      '日期': options.date || new Date().toISOString().split('T')[0],
      '收支类型': options.type || '支出',
      '金额': parseFloat(options.amount),
      '二级分类': options.category || '其他',
      '付款账户': accountRecordId,
      '备注': options.note || '',
    };

    // 写入
    await api.upsertRecord(ledgerTable.table_id, recordData);

    spinner.succeed(chalk.green('✅ 记账成功！'));
    console.log(chalk.blue('\n记录信息:'));
    console.log(`  日期: ${recordData['日期']}`);
    console.log(`  收支: ${recordData['收支类型']}`);
    console.log(`  金额: ¥${recordData['金额']}`);
    console.log(`  分类: ${recordData['二级分类']}`);
    console.log(`  账户: ${options.account}`);
    if (recordData['备注']) console.log(`  备注: ${recordData['备注']}`);

  } catch (e) {
    spinner.fail('记账失败');
    console.error(chalk.red(e.message));
  }
}

module.exports = record;
