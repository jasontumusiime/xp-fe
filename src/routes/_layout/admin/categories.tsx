import { createFileRoute } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Plus } from "lucide-react"

import { CategoriesService, type CategoryCreate, type SubCategoryCreate } from "@/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogClose, DialogContent, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { LoadingButton } from "@/components/ui/loading-button"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

export const Route = createFileRoute("/_layout/admin/categories")({
  component: AdminCategories,
})

function AdminCategories() {
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [selectedCategory, setSelectedCategory] = useState<string>("")

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: () => CategoriesService.listCategories(),
  })

  const { data: subcategories } = useQuery({
    queryKey: ["subcategories", selectedCategory],
    queryFn: () => CategoriesService.listSubcategories({ categoryId: selectedCategory || undefined }),
  })

  // Category mutations
  const addCategory = useMutation({
    mutationFn: (data: CategoryCreate) => CategoriesService.createCategory({ requestBody: data }),
    onSuccess: () => { showSuccessToast("Category added"); qc.invalidateQueries({ queryKey: ["categories"] }) },
    onError: handleError.bind(showErrorToast),
  })

  const toggleCategory = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      CategoriesService.updateCategory({ categoryId: id, requestBody: { is_active } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
    onError: handleError.bind(showErrorToast),
  })

  // SubCategory mutations
  const addSubCategory = useMutation({
    mutationFn: (data: SubCategoryCreate) => CategoriesService.createSubcategory({ requestBody: data }),
    onSuccess: () => { showSuccessToast("Sub-category added"); qc.invalidateQueries({ queryKey: ["subcategories", selectedCategory] }) },
    onError: handleError.bind(showErrorToast),
  })

  const toggleSubCategory = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      CategoriesService.updateSubcategory({ subcategoryId: id, requestBody: { is_active } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subcategories", selectedCategory] }),
    onError: handleError.bind(showErrorToast),
  })

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Categories</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Categories panel */}
        <div className="rounded-md border">
          <div className="flex items-center justify-between px-4 py-3 border-b bg-muted">
            <h2 className="font-semibold text-sm">Categories</h2>
            <AddCategoryDialog onSave={(name, desc) => addCategory.mutate({ name, description: desc })} isPending={addCategory.isPending} />
          </div>
          {(categories?.data ?? []).length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">No categories yet.</p>
          ) : (
            <ul>
              {categories?.data.map((cat) => (
                <li
                  key={cat.id}
                  className={`flex items-center justify-between px-4 py-2 border-t text-sm cursor-pointer hover:bg-muted/40 ${selectedCategory === cat.id ? "bg-muted" : ""}`}
                  onClick={() => setSelectedCategory(cat.id)}
                >
                  <span className={cat.is_active ? "" : "line-through text-muted-foreground"}>{cat.name}</span>
                  <Badge
                    variant={cat.is_active ? "default" : "secondary"}
                    className="cursor-pointer text-xs"
                    onClick={(e) => { e.stopPropagation(); toggleCategory.mutate({ id: cat.id, is_active: !cat.is_active }) }}
                  >
                    {cat.is_active ? "Active" : "Inactive"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* SubCategories panel */}
        <div className="rounded-md border">
          <div className="flex items-center justify-between px-4 py-3 border-b bg-muted">
            <h2 className="font-semibold text-sm">
              Sub-categories {selectedCategory ? `— ${categories?.data.find((c) => c.id === selectedCategory)?.name}` : ""}
            </h2>
            {selectedCategory && (
              <AddSubCategoryDialog
                categories={categories?.data ?? []}
                selectedCategoryId={selectedCategory}
                onSave={(name, desc, catId) => addSubCategory.mutate({ name, description: desc, category_id: catId })}
                isPending={addSubCategory.isPending}
              />
            )}
          </div>
          {!selectedCategory ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">Select a category to view sub-categories.</p>
          ) : (subcategories?.data ?? []).length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">No sub-categories yet.</p>
          ) : (
            <ul>
              {subcategories?.data.map((sub) => (
                <li key={sub.id} className="flex items-center justify-between px-4 py-2 border-t text-sm hover:bg-muted/40">
                  <span className={sub.is_active ? "" : "line-through text-muted-foreground"}>{sub.name}</span>
                  <Badge
                    variant={sub.is_active ? "default" : "secondary"}
                    className="cursor-pointer text-xs"
                    onClick={() => toggleSubCategory.mutate({ id: sub.id, is_active: !sub.is_active })}
                  >
                    {sub.is_active ? "Active" : "Inactive"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Dialogs ───────────────────────────────────────────────

function AddCategoryDialog({ onSave, isPending }: { onSave: (name: string, desc: string) => void; isPending: boolean }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [desc, setDesc] = useState("")
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><Plus className="mr-1 h-3 w-3" />Add</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Add Category</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <Input placeholder="Name *" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="Description (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
        </div>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
          <LoadingButton loading={isPending} onClick={() => { if (name.trim()) { onSave(name.trim(), desc.trim()); setName(""); setDesc(""); setOpen(false) } }}>Save</LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AddSubCategoryDialog({
  categories, selectedCategoryId, onSave, isPending,
}: {
  categories: { id: string; name: string }[]
  selectedCategoryId: string
  onSave: (name: string, desc: string, categoryId: string) => void
  isPending: boolean
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [desc, setDesc] = useState("")
  const [catId, setCatId] = useState(selectedCategoryId)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><Plus className="mr-1 h-3 w-3" />Add</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Add Sub-category</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <Select value={catId} onValueChange={setCatId}>
            <SelectTrigger><SelectValue placeholder="Category *" /></SelectTrigger>
            <SelectContent>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
          <Input placeholder="Name *" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="Description (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
        </div>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
          <LoadingButton loading={isPending} onClick={() => { if (name.trim() && catId) { onSave(name.trim(), desc.trim(), catId); setName(""); setDesc(""); setOpen(false) } }}>Save</LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
