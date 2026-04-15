/**
 * create-base 命令：从零创建完整财务账本
 */
const chalk = require('chalk');
const ora = require('ora');
const { spawn } = require('child_process');

const TABLE_CONFIGS = [
  {
    name: '流水账表',
    fields: [
      { name: '日期', type: 'datetime', style: { format: 'yyyy/MM/dd' } },
      { name: '收支类型', type: 'select', options: ['支出', '收入', '转账'], multiple: false },
      { name: '金额', type: 'number', style: { type: 'currency', currency_code: 'CNY', precision: 2 } },
      { name: '二级分类', type: 'select', options: ['餐饮', '交通', '日用', '通讯', '医疗', '教育', '服饰', '娱乐', '旅行', '礼品', '工资', '理财', '其他'], multiple: false },
      { name: '付款账户', type: 'link', description: '账户管理表' },
      { name: '对方账户', type: 'link', description: '账户管理表' },
      { name: '标签', type: 'select', multiple: true },
      { name: '备注', type: 'text' },
    ],
  },
  {
    name: '账户管理表',
    fields: [
      { name: '账户名称', type: 'text' },
      { name: '账户持有人', type: 'user', multiple: true },
      { name: '账户类型', type: 'select', options: ['现金资产', '信用卡', '短期负债'], multiple: false },
      { name: '初始余额', type: 'number', style: { type: 'currency', currency_code: 'CNY', precision: 2 } },
      { name: '是否算净资产', type: 'checkbox' },
    ],
  },
  {
    name: '负债台账表',
    fields: [
      { name: '负债名称', type: 'text' },
      { name: '负债归属人', type: 'user', multiple: true },
      { name: '贷款机构', type: 'text' },
      { name: '放款日期', type: 'datetime', style: { format: 'yyyy/MM/dd' } },
      { name: '贷款总期数', type: 'number' },
      { name: '已还期数', type: 'number' },
      { name: '每月应还本息', type: 'number', style: { type: 'currency', currency_code: 'CNY', precision: 2 } },
      { name: '贷款总本金', type: 'number', style: { type: 'currency', currency_code: 'CNY', precision: 2 } },
      { name: '年化利率', type: 'number' },
      { name: '分期利息', type: 'number', style: { type: 'currency', currency_code: 'CNY', precision: 2 } },
    ],
  },
  {
    name: '投资台账表',
    fields: [
      { name: '资产名称', type: 'text' },
      { name: '持有人', type: 'user', multiple: true },
      { name: '资产类型', type: 'select', options: ['股票', '基金', '定存', '其他'], multiple: false },
      { name: '持仓平台', type: 'select', options: ['支付宝', '微信', '银行', '券商', '其他'], multiple: false },
      { name: '买入成本', type: 'number', style: { type: 'currency', currency_code: 'CNY', precision: 2 } },
      { name: '当前市值', type: 'number', style: { type: 'currency', currency_code: 'CNY', precision: 2 } },
    ],
  },
  {
    name: '分类映射表',
    fields: [
      { name: '二级分类', type: 'text' },
      { name: '一级分类', type: 'select', options: ['生存开支', '弹性消费', '固定开支', '工资收入', '副业收入', '理财收入', '其他收入', '调整流水'], multiple: false },
    ],
  },
];

// 容错的 execSync（不抛异常，返回 result 对象）
function exec(cmd) {
  try {
    const r = require('child_process').execSync(cmd, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024, shell: true });
    try { return JSON.parse(r); }
    catch { return { ok: false, error: { message: String(r).slice(0, 300) } }; }
  } catch (e) {
    return { ok: false, error: { message: (e.stdout || e.message || '').slice(0, 300) } };
  }
}

async function createBase(options) {
  const spinner = ora('正在创建账本...').start();

  try {
    // 检查 lark-cli
    try {
      require('child_process').execSync('lark-cli --version', { encoding: 'utf-8' });
    } catch {
      spinner.fail('lark-cli 未安装');
      console.log(chalk.yellow('  npm install -g @larksuite/oapi-sdk-cli'));
      console.log(chalk.yellow('  lark-cli auth login'));
      return;
    }

    // 获取 base ID（优先用传入的，否则新建）
    let baseId = options.token || process.env.LARK_BASE_ID;

    if (!baseId) {
      spinner.text = '正在创建 Base...';
      const baseResult = exec(`lark-cli base +base-create --name "家庭财务账本"`);
      baseId = baseResult.data?.base?.base_token;
      if (!baseId) {
        spinner.fail('Base 创建失败'); console.error(baseResult); return;
      }
      spinner.succeed(`Base 创建成功: ${chalk.green(baseId)}`);
      console.log(chalk.blue(`  访问地址: https://yueec88cps.feishu.cn/base/${baseId}\n`));
    } else {
      spinner.succeed(`使用已有 Base: ${chalk.green(baseId)}`);
    }
    console.log(chalk.yellow('正在创建 5 张表和字段...\n'));

    // 检查已有表
    const existingTables = {};
    const listResult = exec(`lark-cli base +table-list --base-token ${baseId}`);
    (listResult.data?.items || []).forEach(t => { existingTables[t.table_name] = t.table_id; });

    // 创建表
    const tableIds = {};
    for (const cfg of TABLE_CONFIGS) {
      if (existingTables[cfg.name]) {
        tableIds[cfg.name] = existingTables[cfg.name];
        spinner.text = `表 ${cfg.name} 已存在，跳过`;
        continue;
      }
      let tableId;
      const t = exec(`lark-cli base +table-create --base-token ${baseId} --name "${cfg.name}"`);
      if (t.data?.table?.table_id) {
        tableId = t.data.table.table_id;
        spinner.text = `表 ${cfg.name} 创建成功`;
      } else {
        // 表可能已存在，从 table-list 重新获取
        const list = exec(`lark-cli base +table-list --base-token ${baseId}`);
        const existing = (list.data?.items || []).find(x => x.table_name === cfg.name);
        if (existing) {
          tableId = existing.table_id;
          spinner.text = `表 ${cfg.name} 已存在（复用）`;
        } else {
          spinner.fail(`创建表 ${cfg.name} 失败`);
          return;
        }
      }
      tableIds[cfg.name] = tableId;
    }

    // 创建字段（检查已存在字段，跳过）
    for (const cfg of TABLE_CONFIGS) {
      const tableId = tableIds[cfg.name];
      if (!tableId) continue;

      // 获取已有字段
      const f = exec(`lark-cli base +field-list --base-token ${baseId} --table-id ${tableId}`);
      const existingFields = (f.data?.items || []).map(i => i.field_name);

      for (const field of cfg.fields) {
        if (existingFields.includes(field.name)) continue;
        const fieldJson = JSON.stringify(field).replace(/"/g, '\\"');
        try {
          exec(`lark-cli base +field-create --base-token ${baseId} --table-id ${tableId} --json "${fieldJson}"`);
        } catch {}
      }
      spinner.text = `字段 ${cfg.name} 完成`;
    }

    spinner.succeed('所有表和字段创建完成！\n');
    console.log(chalk.green('✅ 家庭财务账本创建完成！'));
    console.log(chalk.blue(`\nBase Token: ${baseId}`));
    console.log(chalk.yellow('\n请保存 Base Token 到环境变量:'));
    console.log(chalk.gray(`  export LARK_BASE_ID=${baseId}`));
    console.log(chalk.gray('  export LARK_ACCESS_TOKEN=<你的 access_token>\n'));

  } catch (e) {
    spinner.fail('创建失败');
    console.error(chalk.red(e.message));
  }
}

module.exports = createBase;
