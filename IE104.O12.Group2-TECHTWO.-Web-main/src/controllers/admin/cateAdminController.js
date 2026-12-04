const general = require('../../models/general.model')
const cate = require('../../models/admin/cateAdmin.model')

const cateAdminController = () => { }

// [GET] /categories_admin/searchkey=?&page=?
cateAdminController.getCategories = async (req, res) => {
    const title = 'QUẢN LÝ DANH MỤC SẢN PHẨM'
    // lấy từ khóa searchKey=?
    let admin = req.admin
    let searchKey = req.query.searchKey
    let page = req.query.page ? req.query.page : 1
    let limit = 10

    let categories = await cate.getCategories(searchKey, page, limit)
    let formatFunction = await general.formatFunction()

    res.status(200).render('admin/pages/cate_admin', {
        title: title,
        admin: admin,
        data: categories,
        formatFunction: formatFunction,
    })
}

// [GET] /categories_admin/searchkey=?&page=?
cateAdminController.getProducts = async (req, res) => {
    const title = 'QUẢN LÝ SẢN PHẨM'
    // lấy từ khóa searchKey=?
    let admin = req.admin
    let searchKey = req.query.searchKey
    let page = req.query.page ? req.query.page : 1
    let limit = 10

    let products = await cate.getProducts(searchKey, page, limit)
    let formatFunction = await general.formatFunction()

    res.status(200).render('admin/pages/product_admin', {
        title: title,
        admin: admin,
        data: products,
        formatFunction: formatFunction,
    })
}

cateAdminController.addCategories = async (req, res) => {
    const title = 'QUẢN LÝ DANH MỤC SẢN PHẨM'
    // lấy từ khóa searchKey=?
    let admin = req.admin

    let formatFunction = await general.formatFunction()

    res.status(200).render('admin/pages/cate_view_admin', {
        title: title,
        admin: admin,
        formatFunction: formatFunction,
    })
}

cateAdminController.addProducts = async (req, res) => {
    const title = 'QUẢN LÝ SẢN PHẨM'
    // lấy từ khóa searchKey=?
    let admin = req.admin

    let categories = await general.getCates()
    let formatFunction = await general.formatFunction()

    res.status(200).render('admin/pages/product_view_admin', {
        title: title,
        admin: admin,
        categories: categories,
        formatFunction: formatFunction,
    })
}

// [POST] /admin/categories_admin/add
cateAdminController.postAddCategory = async (req, res) => {
    try {
        const { category_name, category_img, categorry_type } = req.body
        if (typeof category_name !== 'string' || !category_name.trim()) {
            return res.status(400).json({ status: 'error', message: 'Tên danh mục không được để trống' })
        }
        const category_id = await cate.createCategory({
            category_name: category_name.trim(),
            category_img,
            categorry_type,
        })
        return res.status(201).json({ status: 'success', category_id })
    } catch (err) {
        if (err.status) {
            return res.status(err.status).json({ status: 'error', message: err.message })
        }
        console.error('postAddCategory error:', err)
        return res.status(500).json({ status: 'error', message: 'Không thể thêm danh mục' })
    }
}

// [POST] /admin/categories_admin/delete/:id
cateAdminController.deleteCategory = async (req, res) => {
    try {
        const categoryId = Number(req.params.id)
        if (!categoryId) {
            return res.status(400).json({ status: 'error', message: 'ID danh mục không hợp lệ' })
        }
        await cate.deleteCategory(categoryId)
        return res.status(200).json({ status: 'success' })
    } catch (err) {
        if (err.status) {
            return res.status(err.status).json({ status: 'error', message: err.message })
        }
        console.error('deleteCategory error:', err)
        return res.status(500).json({ status: 'error', message: 'Không thể xóa danh mục' })
    }
}

// [POST] /admin/products_admin/add
cateAdminController.postAddProduct = async (req, res) => {
    try {
        const { product_name, category_id } = req.body
        if (typeof product_name !== 'string' || !product_name.trim() || !category_id) {
            return res.status(400).json({ status: 'error', message: 'Thiếu tên sản phẩm hoặc danh mục' })
        }
        const created = await cate.createProduct(req.body)
        return res.status(201).json({ status: 'success', ...created })
    } catch (err) {
        if (err.status) {
            return res.status(err.status).json({ status: 'error', message: err.message })
        }
        console.error('postAddProduct error:', err)
        return res.status(500).json({ status: 'error', message: 'Không thể thêm sản phẩm' })
    }
}

// [POST] /admin/products_admin/delete/:id
cateAdminController.deleteProduct = async (req, res) => {
    try {
        const productId = Number(req.params.id)
        if (!productId) {
            return res.status(400).json({ status: 'error', message: 'ID sản phẩm không hợp lệ' })
        }
        await cate.deleteProduct(productId)
        return res.status(200).json({ status: 'success' })
    } catch (err) {
        if (err.status) {
            return res.status(err.status).json({ status: 'error', message: err.message })
        }
        console.error('deleteProduct error:', err)
        return res.status(500).json({ status: 'error', message: 'Không thể xóa sản phẩm' })
    }
}

module.exports = cateAdminController