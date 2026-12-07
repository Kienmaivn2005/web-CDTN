document.addEventListener("DOMContentLoaded", function () {
	document.querySelectorAll(".copy-btn").forEach(function (btn) {
		btn.addEventListener("click", function () {
			const text = btn.getAttribute("data-copy");
			if (!text) return;
			navigator.clipboard.writeText(text).then(function () {
				const orig = btn.textContent;
				btn.textContent = "Đã chép!";
				setTimeout(function () { btn.textContent = orig; }, 1500);
			});
		});
	});

	const btnMore = document.getElementById("btn-more");
	if (btnMore) {
		btnMore.addEventListener("click", function () {
			window.location.href = "/account/purchase?order_status=Ch%E1%BB%9D%20thanh%20to%C3%A1n";
		});
	}

	const statusEl = document.getElementById("purchase-status");
	const payBoxEl = document.querySelector(".pay_box");
	const checkBtn = document.getElementById("btn-check-api");
	const apiMsgEl = document.getElementById("api-check-msg");

	if (statusEl) {
		const orderId = statusEl.getAttribute("data-order-id");
		const amountText = statusEl.getAttribute("data-amount") || "";
		let timer = null;

		const markPaidUI = function () {
			if (timer) clearInterval(timer);
			statusEl.textContent = "Thanh toán thành công! Đơn hàng của bạn đang được xử lý.";
			statusEl.style.backgroundColor = "#e6f9ee";
			statusEl.style.color = "#0f8a43";
			statusEl.style.borderColor = "#0f8a43";
			if (payBoxEl) {
				payBoxEl.innerHTML =
					'<div style="padding:24px;text-align:center;">' +
					'<p style="font-size:18px;font-weight:700;color:#0f8a43;margin-bottom:8px;">Thanh toán thành công!</p>' +
					'<p style="color:#333;">Đơn hàng <strong>#DH00' + orderId + '</strong> của bạn đang được xử lý.</p>' +
					'</div>' +
					'<button type="button" id="btn-view-order" class="btn btn--outlined pri">Xem chi tiết đơn hàng</button>';
				const viewBtn = document.getElementById("btn-view-order");
				if (viewBtn) {
					viewBtn.addEventListener("click", function () {
						window.location.href = "/account/purchase/" + orderId;
					});
				}
			}
		};

		const checkPayment = function (manual) {
			if (manual && apiMsgEl) {
				apiMsgEl.style.color = "#555";
				apiMsgEl.textContent = "Đang kiểm tra giao dịch qua API...";
			}
			fetch("/order/payment-status?order_id=" + encodeURIComponent(orderId) + "&check_api=1", {
				cache: "no-store"
			})
				.then(function (r) { return r.ok ? r.json() : null; })
				.then(function (data) {
					if (data && data.ok === true && data.order_is_paid === true) {
						markPaidUI();
					} else if (manual && apiMsgEl) {
						apiMsgEl.style.color = "#b45309";
						apiMsgEl.textContent = "Chưa ghi nhận giao dịch chuyển khoản " + amountText + " với nội dung DH00" + orderId + ".";
					}
				})
				.catch(function () {
					if (manual && apiMsgEl) {
						apiMsgEl.style.color = "#b45309";
						apiMsgEl.textContent = "Chưa ghi nhận giao dịch chuyển khoản " + amountText + " với nội dung DH00" + orderId + ".";
					}
				});
		};

		if (statusEl.getAttribute("data-paid") === "1") {
			markPaidUI();
		} else if (orderId) {
			if (checkBtn) {
				checkBtn.addEventListener("click", function () {
					checkPayment(true);
				});
			}
			timer = setInterval(function () {
				checkPayment(false);
			}, 4000);
		}
	}
});
