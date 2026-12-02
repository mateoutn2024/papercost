
import { useEffect, useState } from 'react'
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
  getMaterials,
  getBusinessMaterials,
  createBusinessMaterial,
  updateBusinessMaterial,
  deleteBusinessMaterial,
  type Material,
  type BusinessMaterial,
  type BusinessMaterialInput,
} from '../services/materialService'
import './Materials.css'

const emptyForm = {
  material_id: '',
  custom_name: '',
  purchase_price: '',
  purchase_quantity: '1',
  purchase_unit: 'unidad',
  purchase_date: new Date().toISOString().slice(0, 10),
  notes: '',
}

type FormState = typeof emptyForm

function Materials() {
  const { business } = useAuth()

  const [catalog, setCatalog] = useState<Material[]>([])
  const [materials, setMaterials] = useState<BusinessMaterial[]>([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('Todas')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<BusinessMaterial | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)

  async function loadMaterials() {
    if (!business?.id) return

    setLoading(true)
    setError('')

    try {
      const [catalogData, businessData] = await Promise.all([
        getMaterials(),
        getBusinessMaterials(business.id),
      ])

      setCatalog(catalogData)
      setMaterials(businessData)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al cargar materiales.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    async function fetchData() {
      if (!business?.id) {
        setLoading(false)
        return
      }

      try {
        const [catalogData, businessData] = await Promise.all([
          getMaterials(),
          getBusinessMaterials(business.id),
        ])

        if (!cancelled) {
          setCatalog(catalogData)
          setMaterials(businessData)
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Error al cargar materiales.',
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void fetchData()

    return () => {
      cancelled = true
    }
  }, [business?.id])

  const categories = [
    'Todas',
    ...Array.from(
      new Set(
        materials.map(
          (item) => item.material?.category ?? 'Personalizado',
        ),
      ),
    ),
  ]

  const filteredMaterials = materials.filter((item) => {
    const name = item.material?.name ?? item.custom_name ?? ''
    const itemCategory = item.material?.category ?? 'Personalizado'

    const matchesSearch = `${name} ${item.notes ?? ''}`
      .toLowerCase()
      .includes(search.toLowerCase())

    return (
      matchesSearch &&
      (category === 'Todas' || category === itemCategory)
    )
  })

  function openNew() {
    setEditing(null)
    setForm(emptyForm)
    setFormError('')
    setModalOpen(true)
  }

  function openEdit(item: BusinessMaterial) {
    setEditing(item)

    setForm({
      material_id: item.material_id ?? '',
      custom_name: item.custom_name ?? '',
      purchase_price: String(item.purchase_price),
      purchase_quantity: String(item.purchase_quantity),
      purchase_unit: item.purchase_unit,
      purchase_date: item.purchase_date,
      notes: item.notes ?? '',
    })

    setFormError('')
    setModalOpen(true)
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (!business?.id) return

    const price = Number(form.purchase_price)
    const quantity = Number(form.purchase_quantity)
    const customName = form.custom_name.trim()

    if (!form.material_id && customName.length < 2) {
      setFormError(
        'Seleccioná un material del catálogo o ingresá un nombre propio.',
      )
      return
    }

    if (!Number.isFinite(price) || price < 0) {
      setFormError(
        'Ingresá un precio válido, igual o mayor a cero.',
      )
      return
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setFormError(
        'La cantidad de compra debe ser mayor a cero.',
      )
      return
    }

    if (!form.purchase_unit.trim()) {
      setFormError('Indicá la unidad de compra.')
      return
    }

    const input: BusinessMaterialInput = {
      business_id: business.id,
      material_id: form.material_id || null,
      custom_name: form.material_id ? null : customName,
      purchase_price: price,
      purchase_quantity: quantity,
      purchase_unit: form.purchase_unit.trim(),
      currency: business.currency,
      purchase_date: form.purchase_date,
      notes: form.notes.trim() || null,
    }

    setSaving(true)
    setFormError('')

    try {
      if (editing) {
        const updateInput = {
          material_id: input.material_id,
          custom_name: input.custom_name,
          purchase_price: input.purchase_price,
          purchase_quantity: input.purchase_quantity,
          purchase_unit: input.purchase_unit,
          currency: input.currency,
          purchase_date: input.purchase_date,
          notes: input.notes,
        } = input

        await updateBusinessMaterial(
          editing.id,
          business.id,
          updateInput,
        )
      } else {
        await createBusinessMaterial(input)
      }

      setModalOpen(false)
      await loadMaterials()
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item: BusinessMaterial) {
    if (!business?.id) return

    const name =
      item.material?.name ??
      item.custom_name ??
      'este material'

    if (
      !window.confirm(
        `¿Querés eliminar "${name}" de tus insumos?`,
      )
    ) {
      return
    }

    try {
      await deleteBusinessMaterial(item.id, business.id)
      await loadMaterials()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo eliminar el material.',
      )
    }
  }

  function formatMoney(value: number) {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: business?.currency ?? 'ARS',
    }).format(value)
  }

  return (
    <section className="materials-page">
      <div className="materials-heading">
        <div>
          <span className="eyebrow">GESTIÓN DE INSUMOS</span>
          <h2>Materiales</h2>
          <p>
            Administrá tus materiales, compras y costos de adquisición.
          </p>
        </div>

        <button className="primary-button" onClick={openNew}>
          <Plus size={18} />
          Nuevo material
        </button>
      </div>

      <div className="materials-summary">
        <div className="materials-summary-icon">
          <Package size={22} />
        </div>

        <div>
          <strong>{materials.length}</strong>
          <span>Insumos registrados</span>
        </div>
      </div>

      <div className="materials-toolbar">
        <div className="materials-search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Buscar material..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <button
          className="materials-refresh"
          onClick={() => void loadMaterials()}
          disabled={loading}
          aria-label="Actualizar materiales"
        >
          <RefreshCw size={18} />
        </button>
      </div>

      {loading ? (
        <div className="materials-message">
          Cargando materiales...
        </div>
      ) : error ? (
        <div className="materials-message error">
          <AlertCircle size={19} />
          <span>{error}</span>
          <button onClick={() => void loadMaterials()}>
            Reintentar
          </button>
        </div>
      ) : filteredMaterials.length === 0 ? (
        <div className="materials-message">
          No hay insumos registrados. Usá “Nuevo material” para agregar el primero.
        </div>
      ) : (
        <div className="materials-table-wrapper">
          <table className="materials-table">
            <thead>
              <tr>
                <th>MATERIAL</th>
                <th>CATEGORÍA</th>
                <th>COMPRA</th>
                <th>PRECIO</th>
                <th>COSTO POR UNIDAD</th>
                <th>ACCIONES</th>
              </tr>
            </thead>

            <tbody>
              {filteredMaterials.map((item) => {
                const name =
                  item.material?.name ??
                  item.custom_name ??
                  'Material'

                const categoryName =
                  item.material?.category ?? 'Personalizado'

                const unitCost =
                  item.purchase_price / item.purchase_quantity

                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{name}</strong>
                      {item.notes && <small>{item.notes}</small>}
                    </td>

                    <td>
                      <span className="material-category">
                        {categoryName}
                      </span>
                    </td>

                    <td>
                      {item.purchase_quantity} {item.purchase_unit}
                    </td>

                    <td>{formatMoney(item.purchase_price)}</td>

                    <td>
                      <strong>{formatMoney(unitCost)}</strong>
                      {' / '}
                      {item.purchase_unit}
                    </td>

                    <td>
                      <div className="material-actions">
                        <button
                          aria-label={`Editar ${name}`}
                          onClick={() => openEdit(item)}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          aria-label={`Eliminar ${name}`}
                          onClick={() => void handleDelete(item)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="materials-footnote">
        Los insumos y precios pertenecen a este emprendimiento. El costo
        por unidad se calcula dividiendo el precio de compra por la
        cantidad adquirida.
      </p>

      {modalOpen && (
        <div
          className="material-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setModalOpen(false)
            }
          }}
        >
          <div
            className="material-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="material-modal-title"
          >
            <div className="material-modal-heading">
              <div>
                <span className="eyebrow">GESTIÓN DE INSUMOS</span>
                <h3 id="material-modal-title">
                  {editing ? 'Editar material' : 'Nuevo material'}
                </h3>
              </div>

              <button
                className="material-modal-close"
                onClick={() => setModalOpen(false)}
                aria-label="Cerrar"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={(event) => void handleSubmit(event)}>
              <label>
                Material del catálogo

                <select
                  value={form.material_id}
                  onChange={(event) => {
                    const selectedId = event.target.value
                    const selectedMaterial = catalog.find(
                      (item) => item.id === selectedId,
                    )

                    setForm({
                      ...form,
                      material_id: selectedId,
                      custom_name: '',
                      purchase_unit: selectedMaterial
                        ? selectedMaterial.base_unit
                        : form.purchase_unit,
                    })
                  }}
                >
                  <option value="">Material personalizado</option>

                  {catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.category}
                    </option>
                  ))}
                </select>
              </label>

              {!form.material_id && (
                <label>
                  Nombre del material

                  <input
                    value={form.custom_name}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        custom_name: event.target.value,
                      })
                    }
                    placeholder="Ej. Cartón gris 2 mm"
                    maxLength={150}
                    required
                  />
                </label>
              )}

              <div className="material-form-grid">
                <label>
                  Precio de compra ({business?.currency})

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.purchase_price}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        purchase_price: event.target.value,
                      })
                    }
                    required
                  />
                </label>

                <label>
                  Cantidad comprada

                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={form.purchase_quantity}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        purchase_quantity: event.target.value,
                      })
                    }
                    required
                  />
                </label>
              </div>

              <div className="material-form-grid">
                <label>
                  Unidad de compra

                  <select
                    value={form.purchase_unit}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        purchase_unit: event.target.value,
                      })
                    }
                  >
                    <option value="unidad">Unidad</option>
                    <option value="hoja">Hoja</option>
                    <option value="resma">Resma</option>
                    <option value="metro">Metro</option>
                    <option value="cm">Centímetro</option>
                    <option value="m2">Metro cuadrado</option>
                    <option value="kg">Kilogramo</option>
                    <option value="g">Gramo</option>
                    <option value="litro">Litro</option>
                    <option value="ml">Mililitro</option>
                    <option value="paquete">Paquete</option>
                  </select>
                </label>

                <label>
                  Fecha de compra

                  <input
                    type="date"
                    value={form.purchase_date}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        purchase_date: event.target.value,
                      })
                    }
                    required
                  />
                </label>
              </div>

              <label>
                Notas

                <textarea
                  value={form.notes}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      notes: event.target.value,
                    })
                  }
                  placeholder="Proveedor, características u observaciones..."
                  rows={3}
                />
              </label>

              {formError && (
                <p className="material-form-error">{formError}</p>
              )}

              <div className="material-form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setModalOpen(false)}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving
                    ? 'Guardando...'
                    : editing
                      ? 'Guardar cambios'
                      : 'Crear material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}

export default Materials
