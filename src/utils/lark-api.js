/**
 * 飞书多维表格 API 调用封装
 * 支持两种模式：
 * 1. 直接 HTTP 调用（需要 access_token）
 * 2. 调用 lark-cli（需要本地安装 lark-cli）
 */
const axios = require('axios');
const { execSync } = require('child_process');
const { getToken } = require('./config');

const BASE_URL = 'https://open.feishu.cn/open-apis/bitable/v1';

class LarkAPI {
  constructor(options = {}) {
    this.token = getToken(options);
    this.baseId = options.baseId || process.env.LARK_BASE_ID;
  }

  execLarkCLI(command) {
    try {
      const result = execSync(command, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
      return JSON.parse(result);
    } catch (e) {
      // lark-cli 可能输出非JSON，尝试直接返回
      try {
        return JSON.parse(e.stdout || e.message);
      } catch {
        throw new Error(`lark-cli 执行失败: ${e.message}`);
      }
    }
  }

  async listTables() {
    return this.execLarkCLI(
      `lark-cli base +table-list --base-token ${this.baseId}`
    );
  }

  async listRecords(tableId, options = {}) {
    const limit = options.limit || 100;
    const offset = options.offset || 0;
    return this.execLarkCLI(
      `lark-cli base +record-list --base-token ${this.baseId} --table-id ${tableId} --limit ${limit} --offset ${offset}`
    );
  }

  async upsertRecord(tableId, data) {
    const json = JSON.stringify(data).replace(/"/g, '\\"');
    return this.execLarkCLI(
      `lark-cli base +record-upsert --base-token ${this.baseId} --table-id ${tableId} --json "${json}"`
    );
  }

  async listFields(tableId) {
    return this.execLarkCLI(
      `lark-cli base +field-list --base-token ${this.baseId} --table-id ${tableId}`
    );
  }

  async createTable(name) {
    return this.execLarkCLI(
      `lark-cli base +table-create --base-token ${this.baseId} --name "${name}"`
    );
  }

  async createField(tableId, fieldData) {
    const json = JSON.stringify(fieldData).replace(/"/g, '\\"');
    return this.execLarkCLI(
      `lark-cli base +field-create --base-token ${this.baseId} --table-id ${tableId} --json "${json}"`
    );
  }

  async updateField(tableId, fieldId, fieldData) {
    const json = JSON.stringify(fieldData).replace(/"/g, '\\"');
    return this.execLarkCLI(
      `lark-cli base +field-update --base-token ${this.baseId} --table-id ${tableId} --field-id ${fieldId} --json "${json}"`
    );
  }
}

module.exports = LarkAPI;
