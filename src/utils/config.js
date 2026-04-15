/**
 * 获取飞书认证 Token
 */
function getToken(options) {
  return options.token || process.env.LARK_BASE_TOKEN || process.env.LARK_ACCESS_TOKEN;
}

/**
 * 获取 base ID
 */
function getBaseId(options) {
  return options.baseId || process.env.LARK_BASE_ID;
}

/**
 * 格式化货币
 */
function formatCurrency(amount) {
  if (amount === null || amount === undefined) return '¥0.00';
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return '¥0.00';
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
  }).format(num);
}

/**
 * 格式化日期
 */
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * 获取时间范围对应的飞书筛选值
 */
function getPeriodFilter(period) {
  const map = {
    today: 'CurrentDay',
    yesterday: 'CurrentDay - 1',
    thisweek: 'CurrentWeek',
    thismonth: 'CurrentMonth',
    lastmonth: 'LastMonth',
    last3m: 'Last3Months',
    last6m: 'Last6Months',
    lasty: 'LastYear',
  };
  return map[period] || 'CurrentMonth';
}

module.exports = {
  getToken,
  getBaseId,
  formatCurrency,
  formatDate,
  getPeriodFilter,
};
