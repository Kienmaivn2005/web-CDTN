document.addEventListener("DOMContentLoaded", function () {
	const vcbBtn = document.getElementById("bank-vietcombank");
	const vcbInfo = document.getElementById("pay_info-vietcombank");
	if (vcbBtn) vcbBtn.style.borderColor = "var(--primary-color-1)";
	if (vcbInfo) vcbInfo.style.display = "block";

	// Copy buttons for account number and transfer content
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

	const btnHomePage = document.getElementById("btn-home-page");
	if (btnHomePage) {
		btnHomePage.addEventListener("click", function () {
			window.location.href = "/account/purchase?order_status=Ch%E1%BB%9D%20thanh%20to%C3%A1n";
		});
	}

	// Poll SePay payment confirmation every 3 seconds
	const statusEl = document.getElementById("purchase-status");
	if (statusEl) {
		const orderId = statusEl.getAttribute("data-order-id");
		const markPaidUI = function () {
			statusEl.textContent = "Đơn hàng đã được thanh toán thành công!";
			statusEl.style.backgroundColor = "#e6f9ee";
			statusEl.style.color = "#0f8a43";
			statusEl.style.borderColor = "#0f8a43";
			const hint = document.getElementById("pay-use-hint");
			if (hint) {
				hint.textContent = "Thanh toán đã được xác nhận tự động qua SePay. Đang chuyển đến đơn hàng của bạn...";
			}
			if (btnHomePage) {
				btnHomePage.textContent = "Xem đơn hàng";
				btnHomePage.onclick = function () {
					window.location.href = "/account/purchase/" + orderId;
				};
			}
		};

		if (statusEl.getAttribute("data-paid") === "1") {
			markPaidUI();
		} else if (orderId) {
			const timer = setInterval(function () {
				fetch("/order/payment-status?order_id=" + encodeURIComponent(orderId))
					.then(function (r) { return r.ok ? r.json() : null; })
					.then(function (data) {
						if (data && data.order_is_paid) {
							clearInterval(timer);
							markPaidUI();
							setTimeout(function () {
								window.location.href = "/account/purchase/" + orderId;
							}, 2000);
						}
					})
					.catch(function () { });
			}, 3000);
		}
	}
});
