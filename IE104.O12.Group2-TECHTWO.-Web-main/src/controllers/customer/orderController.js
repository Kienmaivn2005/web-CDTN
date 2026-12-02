const { promisify } = require("util")
const index = require("../../models/customer/index.model")
const order = require("../../models/customer/order.model")
const general = require("../../models/general.model")
const account = require("../../models/customer/account.model")

const orderController = () => { }

// [POST] /order/addCart
orderController.addCart = async (req, res) => {
	let customer_id = 0

	if (req.user) {
		customer_id = req.user.customer_id
	} else {
		return res.status(401).json({
			status: "NotAuth",
		})
	}

	let product_variant_id = req.body.product_variant_id
	let cart_quantity = req.body.cart_quantity

	let result = await order.addCart(
		customer_id,
		product_variant_id,
		cart_quantity
	)

	if (result) {
		return res.json({
			status: "success",
		})
	} else {
		return res.json({
			status: "error",
		})
	}
}

// [GET] /order/cart
orderController.cart = async (req, res) => {
	customer_id = req.user.customer_id
	let header_user = await index.header_user(req)
	let header = await index.header(req)
	let detailCart = await order.getDetailCart(customer_id)
	let formatFunction = await general.formatFunction()

	res.render("./pages/order/cart", {
		header: header,
		user: header_user,
		detailCart: detailCart,
		formatFunction: formatFunction,
	})
}

// [POST] /order/cart/delete
orderController.deleteCart = async (req, res) => {
	let customer_id = req.user.customer_id
	let productsCartDelete = req.body

	order.deleteCart(customer_id, productsCartDelete, function (err, success) {
		if (success) {
			return res.status(200).json({
				status: "success",
			})
		} else {
			return res.status(404).json({
				status: "error",
			})
		}
	})
}

// [POST] /order/cart/update
orderController.updateCart = async (req, res) => {
	let customer_id = req.user.customer_id
	let productsCartUpdate = req.body.productsCartUpdate
	let productsCartUpdateOld = req.body.productsCartUpdateOld

	await order.deleteCart(customer_id, productsCartUpdate, function (err, success) { })
	await order.deleteCart(customer_id, productsCartUpdateOld, function (err, success) { })

	await order.updateCart(customer_id, productsCartUpdate, function (err, success) {
		if (success) {
			return res.status(200).json({
				status: "success",
			})
		} else {
			return res.status(404).json({
				status: "error",
			})
		}
	})
}

// [GET] /order/information
orderController.information = async (req, res) => {
	let header_user = await index.header_user(req)
	let header = await index.header(req)
	let formatFunction = await general.formatFunction()

	res.render("./pages/order/information", {
		header: header,
		user: header_user,
		formatFunction: formatFunction,
	})
}

// [POST] /order/information
orderController.informationPost = async (req, res) => {
	let orderInformation = req.body

	let customer_id = req.user.customer_id
	let orderInfo = orderInformation.orderInfo
	let orderDetails = orderInformation.orderDetails

	order.insertOrder(
		customer_id,
		orderInfo,
		orderDetails,
		function (err, success, order_id, paying_method_id) {
			if (err) {
				return res.status(404).json({
					status: "error",
				})
			} else if (success) {
				order.deleteCart(customer_id, orderDetails, function (err, success) { })
				res.status(200).json({
					status: "success",
					order_id: order_id,
					paying_method_id: orderInfo.paying_method_id,
				})
			}
		}
	)
}

// [GET] /order/payment?paying_method_id=x&order_id=y
orderController.payment = async (req, res) => {
	let paying_method_id = req.query.paying_method_id
	let order_id = req.query.order_id

	let customer_id = req.user.customer_id
	let header_user = await index.header_user(req)
	let header = await index.header(req)
	let formatFunction = await general.formatFunction()

	let purchase = await account.getPurchaseHistory(customer_id, 0, order_id)

	const purchaseItem = purchase[0]
	const buildSepayInfo = () => {
		const totalAmount = (purchaseItem && purchaseItem.order_details)
			? purchaseItem.order_details.reduce((sum, d) => sum + Number(d.order_detail_price_after || 0), 0)
			: 0
		const bankCode = (process.env.SEPAY_BANK_CODE || 'MB').trim()
		const bankName = (process.env.SEPAY_BANK_NAME || 'Ngân hàng TMCP Quân đội (MB Bank) (MB)').trim()
		const bankAcc = (process.env.SEPAY_BANK_ACC || '0968372005').trim()
		const accName = (process.env.SEPAY_ACC_NAME || 'MAI DAM THE KIEN').trim()
		const transferContent = `DH00${order_id}`
		const qrUrl = `https://qr.sepay.vn/img?acc=${encodeURIComponent(bankAcc)}&bank=${encodeURIComponent(bankCode)}&amount=${totalAmount}&des=${encodeURIComponent(transferContent)}`
		return { bankCode, bankName, bankAcc, accName, totalAmount, transferContent, qrUrl }
	}

	if (paying_method_id == 2) {
		res.render("./pages/order/atm", {
			header: header,
			user: header_user,
			formatFunction: formatFunction,
			purchase: purchaseItem,
			sepay: buildSepayInfo(),
		})
	} else {
		const isStorePickup = String(paying_method_id) === '1'
		const totalAmount = (purchaseItem && purchaseItem.order_details)
			? purchaseItem.order_details.reduce((sum, d) => sum + Number(d.order_detail_price_after || 0), 0)
			: 0
		res.render("./pages/order/direct", {
			header: header,
			user: header_user,
			formatFunction: formatFunction,
			purchase: purchaseItem,
			totalAmount,
			paymentTitle: isStorePickup
				? 'Thanh toán trực tiếp tại cửa hàng'
				: 'Thanh toán trực tiếp khi nhận hàng',
			paymentMessage: isStorePickup
				? 'Đơn hàng của bạn đã được ghi nhận. Vui lòng đến cửa hàng TECHTWO để nhận sản phẩm và thanh toán trực tiếp.'
				: 'Đơn hàng của bạn đang được xử lý. Vui lòng thanh toán trực tiếp cho nhân viên giao hàng khi nhận hàng.',
		})
	}
}

orderController.cancelOrder = async (req, res) => {
	let order_id = req.body.order_id;

	await order.updateCancelOrder(order_id, function (err, success) {
		if (err) {
			res.status(404).json({
				status: 'error',
			})
		} else {
			res.status(200).json({
				status: 'success',
			})
		}
	})
}

// [GET] /order/payment-status?order_id=...
orderController.paymentStatus = async (req, res) => {
	res.set('Cache-Control', 'no-store')
	try {
		const orderId = Number(req.query.order_id)
		if (!orderId) {
			return res.status(400).json({ ok: false, error: 'Missing order_id' })
		}
		const row = await order.getOrderForPayment(orderId)
		if (!row || row.customer_id !== req.user.customer_id) {
			return res.status(404).json({ ok: false, error: 'Order not found' })
		}

		let isPaid = Number(row.order_is_paid) === 1
		let orderStatus = row.order_status
		const expectedAmount = Number(row.computed_total || row.order_total_after || 0)

		// Optional direct SePay API check when SEPAY_API_TOKEN is configured
		const sepayToken = (process.env.SEPAY_API_TOKEN || '').trim()
		if (!isPaid && req.query.check_api === '1' && sepayToken) {
			try {
				const bankAcc = (process.env.SEPAY_BANK_ACC || '0968372005').trim()
				const apiUrl = `https://my.sepay.vn/userapi/transactions/list?account_number=${encodeURIComponent(bankAcc)}&limit=20`
				const resp = await fetch(apiUrl, {
					headers: { Authorization: `Bearer ${sepayToken}` }
				})
				if (resp.ok) {
					const data = await resp.json()
					const txs = Array.isArray(data.transactions) ? data.transactions : []
					const matched = txs.find((tx) => {
						const amt = Number(tx.amount_in || 0)
						const content = String(tx.transaction_content || '')
						const m = content.match(/DH0*(\d+)/i)
						return m && Number(m[1]) === orderId && (expectedAmount <= 0 || amt >= expectedAmount)
					})
					if (matched) {
						await order.markOrderPaid(orderId)
						isPaid = true
						orderStatus = 'Đang giao hàng'
					}
				}
			} catch (apiErr) {
				console.error('SePay API check error:', apiErr)
			}
		}

		return res.json({
			ok: true,
			order_id: row.order_id,
			order_is_paid: isPaid,
			order_status: orderStatus,
		})
	} catch (err) {
		console.error('paymentStatus error:', err)
		return res.status(500).json({ ok: false, error: 'Server error' })
	}
}

// [GET/POST] /order/sepay-webhook (and /webhook/sepay) - supports both SePay Bank Webhook & IPN
orderController.sepayWebhook = async (req, res) => {
	if (req.method === 'GET' || req.method === 'HEAD') {
		return res.status(200).json({ success: true, message: 'SePay webhook & IPN endpoint ready' })
	}
	try {
		const expectedApiKey = (process.env.SEPAY_API_KEY || '').trim()
		if (expectedApiKey) {
			const authHeader = req.headers['authorization'] || ''
			const secretHeader = req.headers['x-secret-key'] || ''
			const token = (secretHeader || authHeader.replace(/^(Apikey|Bearer)\s+/i, '')).trim()
			if (token !== expectedApiKey) {
				return res.status(401).json({ success: false, message: 'Unauthorized' })
			}
		}

		const payload = req.body || {}
		if (payload.transferType && payload.transferType !== 'in') {
			return res.status(200).json({ success: true, message: 'Ignored outgoing transfer' })
		}
		if (payload.notification_type && payload.notification_type !== 'ORDER_PAID') {
			return res.status(200).json({ success: true, message: `Ignored IPN type: ${payload.notification_type}` })
		}

		const ipnOrderRef = payload.order && (payload.order.order_invoice_number || payload.order.order_description || '');
		const rawText = `${payload.code || ''} ${payload.content || ''} ${payload.description || ''} ${ipnOrderRef}`
		const match = rawText.match(/DH0*(\d+)/i)
		if (!match) {
			return res.status(200).json({ success: true, message: 'No order code found in transfer content' })
		}

		const orderId = Number(match[1])
		const existing = await order.getOrderForPayment(orderId)
		if (!existing) {
			return res.status(200).json({ success: true, message: `Order ${orderId} not found` })
		}

		if (Number(existing.order_is_paid) === 1) {
			return res.status(200).json({ success: true, order_id: orderId, message: 'Already paid' })
		}

		const ipnAmount = (payload.transaction && payload.transaction.transaction_amount) || (payload.order && payload.order.order_amount) || 0
		const transferAmount = Number(payload.transferAmount || ipnAmount || 0)
		const expectedAmount = Number(existing.computed_total || existing.order_total_after || 0)
		if (expectedAmount > 0 && transferAmount < expectedAmount) {
			return res.status(200).json({
				success: true,
				order_id: orderId,
				message: `Insufficient amount: received ${transferAmount}, expected ${expectedAmount}`,
			})
		}

		await order.markOrderPaid(orderId)
		return res.status(200).json({ success: true, order_id: orderId, message: 'Payment confirmed' })
	} catch (err) {
		console.error('sepayWebhook error:', err)
		return res.status(500).json({ success: false, message: 'Internal error' })
	}
}

module.exports = orderController
