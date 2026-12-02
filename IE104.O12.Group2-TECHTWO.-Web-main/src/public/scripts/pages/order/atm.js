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

	// Poll SePay payment confirmation every 3 seconds; only switch state when paid === true
	const statusEl = document.getElementById("purchase-status");
	const payBoxEl = document.querySelector(".pay_box");
	if (statusEl) {
		const orderId = statusEl.getAttribute("data-order-id");
		const markPaidUI = function () {
			statusEl.textContent = "Thanh toán thành công! Đơn hàng của bạn đang được xử lý.";
			statusEl.style.backgroundColor = "#e6f9ee";
			statusEl.style.color = "#0f8a43";
			statusEl.style.borderColor = "#0f8a43";
			if (payBoxEl) {
				payBoxEl.innerHTML =
					'<div style="padding:24px;text-align:center;">' +
					'<p style="font-size:18px;font-weight:700;color:#0f8a43;margin-bottom:8px;">Thanh toán thành công!</p>' +
					'<p style="color:#333;">Đơn hàng <strong>#DH00' + orderId + '</strong> của bạn đang được xử lý.</p>' +
					'</div>';
			}
			if (btnHomePage) {
				btnHomePage.textContent = "Xem chi tiết đơn hàng";
				btnHomePage.onclick = function () {
					window.location.href = "/account/purchase/" + orderId;
				};
			}
		};

		if (statusEl.getAttribute("data-paid") === "1") {
			markPaidUI();
		} else if (orderId) {
			const timer = setInterval(function () {
				fetch("/order/payment-status?order_id=" + encodeURIComponent(orderId), {
					cache: "no-store"
				})
					.then(function (r) { return r.ok ? r.json() : null; })
					.then(function (data) {
						if (data && data.ok === true && data.order_is_paid === true) {
							clearInterval(timer);
							markPaidUI();
						}
					})
					.catch(function () { });
			}, 3000);
		}
	}
});
