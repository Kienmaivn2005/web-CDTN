const db = require('../../config/db/connect');
const util = require('node:util')
const query = util.promisify(db.query).bind(db)
const indexAdmin = require('./indexAdmin.model');

const dashboard = function () { }

dashboard.getSummary = async (req, res) => {
    const rows = await query('SELECT * FROM view_dashboard')
    const summary = rows[0] || { customer_count: 0, quantity_sold: 0, revenue: 0 }
    summary.revenue = indexAdmin.toCurrency(Number(summary.revenue))
    return summary
}

dashboard.getChartTop5 = async (req, res) => {
    let getChartTop5 = `SELECT * FROM view_getchart_top5_product`

    let chartTop5 = await query(getChartTop5)
    return chartTop5
}

dashboard.getChartRevenue = async (req, res) => {
    let getChartRevenue = `SELECT * FROM view_getchart_revenue`

    let chartRevenue = await query(getChartRevenue)
    return chartRevenue
}

module.exports = dashboard