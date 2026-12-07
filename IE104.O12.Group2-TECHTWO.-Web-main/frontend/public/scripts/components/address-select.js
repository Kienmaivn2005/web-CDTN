const addressSelectContainers = document.querySelectorAll('[data-address-select]')

if (addressSelectContainers.length) {
    fetch('/data/vietnam-administrative-units.json', { cache: 'no-store' })
        .then(response => {
            if (!response.ok)
                throw new Error(`Đọc dữ liệu địa chỉ thất bại: HTTP ${response.status}`)
            return response.json()
        })
        .then(provinces => {
            if (!Array.isArray(provinces) || provinces.length !== 34 ||
                provinces.some(province =>
                    typeof province.name !== 'string' ||
                    !Array.isArray(province.wards) ||
                    province.wards.some(unit => typeof unit.name !== 'string')
                )) {
                throw new Error('Dữ liệu địa chỉ không đúng định dạng 34 tỉnh/thành.')
            }

            addressSelectContainers.forEach(container => {
                const provinceSelect = container.querySelector('[data-address-province]')
                const wardSelect = container.querySelector('[data-address-ward]')
                const addressLine = container.querySelector('[data-address-line]')

                provinces.forEach(province => {
                    provinceSelect.add(new Option(province.name, province.name))
                })
                provinceSelect.disabled = false

                const resetWard = () => {
                    const placeholder = new Option('Chọn Phường/Xã/Đặc khu', '', true, true)
                    placeholder.disabled = true
                    wardSelect.replaceChildren(placeholder)
                    wardSelect.disabled = true
                }

                const setProvince = provinceName => {
                    provinceSelect.value = provinceName
                    const province = provinces.find(item => item.name === provinceName)
                    if (!province)
                        return

                    resetWard()
                    province.wards.forEach(unit => {
                        wardSelect.add(new Option(unit.name, unit.name))
                    })
                    wardSelect.disabled = false
                }

                provinceSelect.addEventListener('change', () => {
                    resetWard()

                    const province = provinces.find(item => item.name === provinceSelect.value)
                    if (!province)
                        return

                    province.wards.forEach(unit => {
                        wardSelect.add(new Option(unit.name, unit.name))
                    })
                    wardSelect.disabled = false
                })

                const currentAddress = container.dataset.currentAddress
                if (!currentAddress)
                    return

                const province = provinces.find(item => currentAddress.includes(item.name))
                const unit = province && province.wards.find(item => currentAddress.includes(item.name))
                if (!province || !unit)
                    return

                setProvince(province.name)
                wardSelect.value = unit.name
                if (addressLine) {
                    addressLine.value = currentAddress
                        .split(',')
                        .map(part => part.trim())
                        .filter(part => part && part !== province.name && part !== unit.name)
                        .join(', ')
                }
            })
        })
        .catch(error => {
            console.error('Không thể tải dữ liệu địa chỉ:', error)
            addressSelectContainers.forEach(container => {
                const errorMessage = container.querySelector('[data-address-error]')
                if (errorMessage)
                    errorMessage.textContent = 'Không tải được danh sách địa chỉ. Vui lòng tải lại trang.'
            })
        })
}
