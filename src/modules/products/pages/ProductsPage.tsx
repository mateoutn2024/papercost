
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Search,
  Plus,
  RefreshCw,
  Package,
  AlertCircle,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'
import { useAuth } from '../../../auth/AuthContext'
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  type Product,
  type ProductInput,
  type ProductStatus,
} from '../services/productService'
import './Products.css'

const emptyForm = {
  name: '',
  description: '',
  sku: '',
  status: 'active' as ProductStatus,
}

function Products() {
  const { business } = useAuth()
  const businessId = business?.id ?? null

  const [products, setProducts] = useState<Product[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const canEdit = ['owner', 'admin', 'editor'].includes(business?.role ?? '')
  const canDelete = ['owner', 'admin'].includes(business?.role ?? '')

  async function loadProducts() {
    if (!businessId) return

    setLoading(true)
    setError('')

    try {
      const data = await getProducts(businessId)
      setProducts(data)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los productos.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!businessId) return

    let cancelled = false

    const fetchProducts = async (id: string) => {
      try {
        const data = await getProducts(id)

        if (!cancelled) {
          setProducts(data)
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudieron cargar los productos.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void fetchProducts(businessId)

    return () => {
      cancelled = true
    }
  }, [businessId])

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return products.filter((product) => {
      const matchesSearch = [
        product.name,
        product.description ?? '',
        product.sku ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(normalizedSearch)

      const matchesStatus =
        statusFilter === 'all' || product.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [products, search, statusFilter])

  function openCreateModal() {
    setEditing(null)
    setForm(emptyForm)
    setFormError('')
    setModalOpen(true)
  }

  function openEditModal(product: Product) {
    setEditing(product)
    setForm({
      name: product.name,
      description: product.description ?? '',
      sku: product.sku ?? '',
      status: product.status,
    })
    setFormError('')
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return

    setModalOpen(false)
    setEditing(null)
    setForm(emptyForm)
    setFormError('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!businessId) {
      setFormError('No se encontró el emprendimiento activo.')
      return
    }

    const name = form.name.trim()

    if (name.length < 2 || name.length > 120) {
      setFormError('El nombre debe tener entre 2 y 120 caracteres.')
      return
    }

    const input: ProductInput = {
      business_id: businessId,
      name,
      description: form.description.trim() || null,
      sku: form.sku.trim() || null,
      status: form.status,
    }

    setSaving(true)
    setFormError('')

    try {
      if (editing) {
        const updated = await updateProduct(editing.id, businessId, {
          name: input.name,
          description: input.description,
          sku: input.sku,
          status: input.status,
        })

        setProducts((current) =>
          current.map((item) =>
            item.id === updated.id ? updated : item
          )
        )
      } else {
        const created = await createProduct(input)
        setProducts((current) => [created, ...current])
      }

      setModalOpen(false)
      setEditing(null)
      setForm(emptyForm)
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el producto.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(product: Product) {
    if (!businessId || !canDelete) return

    const confirmed = window.confirm(
      `¿Querés eliminar el producto "${product.name}"? Esta acción no se puede deshacer.`
    )

    if (!confirmed) return

    try {
      await deleteProduct(product.id, businessId)

      setProducts((current) =>
        current.filter((item) => item.id !== product.id)
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo eliminar el producto.'
      )
    }
  }

  const activeCount = products.filter(
    (product) => product.status === 'active'
  ).length

  function statusLabel(status: ProductStatus) {
    const labels: Record<ProductStatus, string> = {
      active: 'Activo',
      inactive: 'Inactivo',
      archived: 'Archivado',
    }

    return labels[status]
  }

  return (
    <section className="products-page">
      <div className="products-heading">
        <div>
          <span className="eyebrow">CATÁLOGO DE PRODUCTOS</span>
          <h2>Productos</h2>
          <p>Administrá los productos que fabricás y comercializás.</p>
        </div>

        {canEdit && (
          <button
            className="products-primary-button"
            onClick={openCreateModal}
          >
            <Plus size={18} />
            Nuevo producto
          </button>
        )}
      </div>

      <div className="products-summary-grid">
        <article className="products-summary-card">
          <div className="products-summary-icon">
            <Package size={22} />
          </div>
          <div>
            <strong>{products.length}</strong>
            <span>Productos registrados</span>
          </div>
        </article>

        <article className="products-summary-card">
          <div className="products-summary-icon active">
            <Package size={22} />
          </div>
          <div>
            <strong>{activeCount}</strong>
            <span>Productos activos</span>
          </div>
        </article>
      </div>

      <div className="products-toolbar">
        <div className="products-search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Buscar producto, descripción o SKU..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filtrar por estado"
        >
          <option value="all">Todos los estados</option>
          <option value="active">Activos</option>
          <option value="inactive">Inactivos</option>
          <option value="archived">Archivados</option>
        </select>

        <button
          className="products-refresh"
          onClick={() => void loadProducts()}
          disabled={loading}
          aria-label="Actualizar productos"
        >
          <RefreshCw size={18} />
        </button>
      </div>

      {error && (
        <div className="products-alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            onClick={() => setError('')}
            aria-label="Cerrar error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="products-empty">Cargando productos...</div>
      ) : filteredProducts.length === 0 ? (
        <div className="products-empty">
          <Package size={30} />

          <strong>
            {products.length === 0
              ? 'Todavía no tenés productos registrados'
              : 'No se encontraron productos'}
          </strong>

          <span>
            {products.length === 0
              ? 'Creá tu primer producto para empezar a organizar tu producción.'
              : 'Probá con otra búsqueda o cambiá el filtro.'}
          </span>

          {products.length === 0 && canEdit && (
            <button
              className="products-primary-button"
              onClick={openCreateModal}
            >
              <Plus size={17} />
              Crear primer producto
            </button>
          )}
        </div>
      ) : (
        <div className="products-table-wrapper">
          <table className="products-table">
            <thead>
              <tr>
                <th>PRODUCTO</th>
                <th>SKU</th>
                <th>ESTADO</th>
                <th>FECHA DE ALTA</th>
                {(canEdit || canDelete) && <th>ACCIONES</th>}
              </tr>
            </thead>

            <tbody>
              {filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td>
                    <strong>{product.name}</strong>
                    {product.description && (
                      <small>{product.description}</small>
                    )}
                  </td>

                  <td>{product.sku || '—'}</td>

                  <td>
                    <span className={`product-status ${product.status}`}>
                      {statusLabel(product.status)}
                    </span>
                  </td>

                  <td>
                    {new Date(product.created_at).toLocaleDateString('es-AR')}
                  </td>

                  {(canEdit || canDelete) && (
                    <td>
                      <div className="products-actions">
                        {canEdit && (
                          <button
                            onClick={() => openEditModal(product)}
                            aria-label={`Editar ${product.name}`}
                            title="Editar"
                          >
                            <Pencil size={16} />
                          </button>
                        )}

                        {canDelete && (
                          <button
                            className="delete"
                            onClick={() => void handleDelete(product)}
                            aria-label={`Eliminar ${product.name}`}
                            title="Eliminar"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="products-footnote">
        En esta etapa se administra el catálogo. Las recetas, consumos de
        insumos y costos de fabricación se incorporarán en el siguiente módulo.
      </p>

      {modalOpen && (
        <div
          className="products-modal-backdrop"
          onMouseDown={closeModal}
        >
          <section
            className="products-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="products-modal-heading">
              <div>
                <span className="eyebrow">
                  {editing ? 'ACTUALIZACIÓN' : 'NUEVO REGISTRO'}
                </span>

                <h3 id="product-modal-title">
                  {editing ? 'Editar producto' : 'Nuevo producto'}
                </h3>
              </div>

              <button
                className="products-modal-close"
                onClick={closeModal}
                disabled={saving}
                aria-label="Cerrar"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>
                Nombre del producto *
                <input
                  autoFocus
                  required
                  minLength={2}
                  maxLength={120}
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  placeholder="Ej. Zorro geométrico 30 cm"
                />
              </label>

              <label>
                Código SKU
                <input
                  maxLength={60}
                  value={form.sku}
                  onChange={(event) =>
                    setForm({ ...form, sku: event.target.value })
                  }
                  placeholder="Ej. PAP-ZOR-030"
                />
                <small>
                  Opcional. Debe ser único dentro del emprendimiento.
                </small>
              </label>

              <label>
                Descripción
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder="Características y detalles del producto..."
                />
              </label>

              <label>
                Estado
                <select
                  value={form.status}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      status: event.target.value as ProductStatus,
                    })
                  }
                >
                  <option value="active">Activo</option>
                  <option value="inactive">Inactivo</option>
                  <option value="archived">Archivado</option>
                </select>
              </label>

              {formError && (
                <div className="products-form-error">
                  <AlertCircle size={16} />
                  {formError}
                </div>
              )}

              <div className="products-modal-actions">
                <button
                  type="button"
                  className="products-secondary-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="products-primary-button"
                  disabled={saving}
                >
                  {saving
                    ? 'Guardando...'
                    : editing
                      ? 'Guardar cambios'
                      : 'Crear producto'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}

export default Products
