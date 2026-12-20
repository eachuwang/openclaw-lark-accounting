# lark-accounting

飞书多维表格家庭财务账本 CLI。

一个跨平台的命令行工具，支持智能记账、账单查询、财务分析，适用于任何 AI Agent（OpenClaw / Claude Code / Cursor / OpenCode / Hermes 等）。

[![npm](https://img.shields.io/badge/npm-lark--accounting-blue)](https://www.npmjs.com/package/lark-accounting)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

---

## 功能

| 命令 | 说明 |
|------|------|
| `lark-accounting create-base` | 从零创建完整财务账本（5张表 + 仪表盘） |
| `lark-accounting record` | 智能记账：交互式 / 参数式 |
| `lark-accounting query` | 账单查询：按时间/分类/账户 |
| `lark-accounting analyze` | 财务分析：收支诊断 + 优化建议 |

---

## 安装

```bash
# npm 全局安装
npm install -g lark-accounting

# 或本地安装
npm install lark-accounting
```

### 前置依赖

1. **lark-cli**（飞书官方 CLI）
   ```bash
   npm install -g @larksuite/oapi-sdk-cli
   lark-cli auth login
   ```

2. **环境变量**
   ```bash
   export LARK_BASE_ID=<你的 Base Token>
   export LARK_ACCESS_TOKEN=<你的 Access Token>
   ```

---

## 快速开始

```bash
# 创建账本（首次使用）
lark-accounting create-base

# 记账（交互式）
lark-accounting record --interactive

# 记账（参数式）
lark-accounting record --amount 15 --account 招行卡 --category 餐饮

# 查询本月账单
lark-accounting query --period thismonth

# 财务分析
lark-accounting analyze
```

---

## 命令详解

### create-base

从零创建完整的家庭财务账本，包含：

- **5张数据表**：流水账表、账户管理表、负债台账表、投资台账表、分类映射表
- **18个仪表盘区块**：CFO 驾驶舱
- **表间关联**：付款账户 link、分类映射表联动、跨表净资产汇总

```bash
lark-accounting create-base
```

### record

智能记账，支持两种模式：

**交互式（推荐新手）：**
```bash
lark-accounting record --interactive
# 依次输入：日期、收支类型、金额、二级分类、账户、备注
```

**参数式（适合 AI 调用）：**
```bash
lark-accounting record \
  --date 2026-04-15 \
  --amount 15 \
  --type 支出 \
  --category 餐饮 \
  --account 招行信用卡 \
  --note 午餐：牛肉面
```

**自然语言解析（AI 模式）：**
```bash
lark-accounting record "今天中午吃牛肉面花了15块，用招行卡付的"
```

### query

账单查询：

```bash
# 本月所有流水
lark-accounting query

# 指定时间范围
lark-accounting query --period thismonth    # 本月
lark-accounting query --period lastmonth     # 上月
lark-accounting query --period last3m        # 近3个月

# 筛选类型
lark-accounting query --type 支出 --period thismonth

# JSON 格式输出（适合程序解析）
lark-accounting query --output json
```

**时间范围参数：** `today` / `yesterday` / `thisweek` / `thismonth` / `lastmonth` / `last3m` / `last6m` / `lasty`

### analyze

财务分析报告：

```bash
lark-accounting analyze
```

**输出内容：**
- 💰 收支健康：储蓄率、必要/弹性/固定支出占比
- 🏦 资产负债：总资产、总负债、净资产、资产负债率
- 📊 负债健康：各贷款剩余本金、利率、还款进度
- 📈 投资健康：持仓收益率、浮动盈亏
- 💡 优化建议：根据指标匹配生成个性化建议

---

## AI Agent 集成

所有 AI Agent 都可以通过 **shell 执行** 调用本工具：

### OpenClaw Skill 调用

```javascript
// 在 OpenClaw skill 中调用
const { execSync } = require('child_process');

// 记账
execSync('lark-accounting record --amount 15 --account 招行卡 --category 餐饮');

// 查询
const result = execSync('lark-accounting query --period thismonth --output json');
const data = JSON.parse(result);

// 分析
execSync('lark-accounting analyze');
```

### Claude Code Tool 调用

```json
{
  "tools": [
    {
      "name": "lark_accounting",
      "description": "飞书财务账本操作",
      "input_schema": {
        "type": "object",
        "properties": {
          "command": {
            "type": "string",
            "enum": ["create-base", "record", "query", "analyze"],
            "description": "操作命令"
          },
          "args": {
            "type": "object",
            "description": "命令参数"
          }
        }
      }
    }
  ]
}
```

### Cursor / OpenCode / Hermes

直接执行 shell 命令即可：
```bash
lark-accounting record --amount 15 --account 招行卡
```

---

## 环境变量

| 变量 | 说明 | 必填 |
|------|------|------|
| `LARK_BASE_ID` | 飞书 Base Token | 是 |
| `LARK_ACCESS_TOKEN` | 飞书 Access Token | 是 |

---

## 常见问题

**Q: 提示"未授权"？**
```bash
lark-cli auth login
```

**Q: 如何查看所有账户？**
```bash
# 先查询账户管理表
lark-accounting query --table 账户管理表
```

**Q: 支持哪些 AI Agent？**
所有能执行 shell/Python 的 Agent 都可以调用。

---

## 开源协议

MITNC-1.0 - 详见 [LICENSE](LICENSE) 文件

---

## NPM 发布

```bash
# 登录 npm
npm login

# 发布（首次）
npm publish --access public

# 更新版本
npm version patch
npm publish
```
