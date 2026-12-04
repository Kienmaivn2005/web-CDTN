const db = require('../../config/db/connect')
const util = require('node:util')
const query = util.promisify(db.query).bind(db)

const notifications = {}

notifications.getOrder = async (user_id) => {
    return query(
        `SELECT * FROM view_notifications
         WHERE user_id = ? AND notification_type_id NOT IN (6, 7)`,
        [user_id]
    )
}

notifications.getPromotion = async (user_id) => {
    return query(
        `SELECT * FROM view_notifications
         WHERE user_id = ? AND notification_type_id IN (6, 7)`,
        [user_id]
    )
}

notifications.readNotification = async ({ id, noti_id }) => {
    const rows = await query(
        'SELECT 1 FROM user_notification WHERE user_id = ? AND notification_id = ? LIMIT 1',
        [id, noti_id]
    )
    if (!rows.length) return 0
    await query(
        `UPDATE user_notification
         SET user_notification_is_read = 1
         WHERE user_id = ? AND notification_id = ?`,
        [id, noti_id]
    )
    return 1
}

notifications.readAllNotifications = async ({ id, noti_type }) => {
    const notificationType = Number(noti_type)
    if (![1, 2].includes(notificationType)) {
        const error = new Error('Invalid notification type')
        error.status = 400
        throw error
    }

    const typeCondition = notificationType === 1
        ? 'n.notification_type_id NOT IN (6, 7)'
        : 'n.notification_type_id IN (6, 7)'
    const result = await query(
        `UPDATE user_notification un
         JOIN notifications n ON n.notification_id = un.notification_id
         SET un.user_notification_is_read = 1
         WHERE un.user_id = ? AND ${typeCondition}`,
        [id]
    )
    return result.affectedRows
}

module.exports = notifications
