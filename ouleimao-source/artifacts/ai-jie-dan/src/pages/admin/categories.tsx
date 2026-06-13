import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, EyeOff, Eye, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function AdminCategories() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean; catId: number; catName: string; action: "disable" | "enable";
  }>({ open: false, catId: 0, catName: "", action: "disable" });

  const { data: cats = [], isLoading } = useQuery({
    queryKey: ["/api/admin/categories"],
    queryFn: async () => { const r = await fetch("/api/admin/categories"); return r.json(); },
  });

  const topLevel = cats.filter((c: any) => !c.parentId);
  const subCats = (parentId: number) => cats.filter((c: any) => c.parentId === parentId);

  const toggleMutation = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: "disable" | "enable" }) => {
      const r = await fetch(`/api/admin/categories/${id}/${action}`, { method: "POST" });
      if (!r.ok) throw new Error((await r.json()).error ?? "操作失败");
      return r.json();
    },
    onSuccess: (_, { action }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/categories"] });
      toast({ title: action === "disable" ? "分类已禁用，前台不再展示" : "分类已启用" });
    },
    onError: (e: any) => {
      toast({ title: "操作失败", description: e.message, variant: "destructive" });
    },
  });

  const handleEditClick = (cat: any) => {
    toast({
      title: "编辑分类",
      description: `分类「${cat.name}」的在线编辑功能即将上线，不影响前台当前使用。`,
    });
  };

  const handleDisableClick = (cat: any) => {
    setConfirmDialog({ open: true, catId: cat.id, catName: cat.name, action: "disable" });
  };

  const handleEnableClick = (cat: any) => {
    setConfirmDialog({ open: true, catId: cat.id, catName: cat.name, action: "enable" });
  };

  const handleConfirm = () => {
    toggleMutation.mutate({ id: confirmDialog.catId, action: confirmDialog.action });
    setConfirmDialog(d => ({ ...d, open: false }));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">分类管理</h1>
        <Button className="bg-[#1677FF] text-white border-none hover:bg-[#1677FF]/90" onClick={() => toast({ title: "添加分类", description: "在线添加功能即将上线，如需新增请联系开发人员。" })}>
          <Plus className="h-4 w-4 mr-1" />添加分类
        </Button>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>图标</TableHead>
              <TableHead>名称</TableHead>
              <TableHead>标识</TableHead>
              <TableHead>父分类</TableHead>
              <TableHead>排序</TableHead>
              <TableHead>子分类数</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 7 }).map((_, i) => (
                <TableRow key={i}>{Array.from({ length: 9 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-12" /></TableCell>)}</TableRow>
              ))
            ) : topLevel.map((cat: any) => (
              <TableRow key={cat.id} className={cat.isHidden ? "opacity-50" : ""}>
                <TableCell className="text-xs text-muted-foreground">{cat.id}</TableCell>
                <TableCell className="text-xl">{cat.icon}</TableCell>
                <TableCell className="font-medium text-sm">{cat.name}</TableCell>
                <TableCell className="text-xs text-muted-foreground font-mono">{cat.slug}</TableCell>
                <TableCell className="text-xs text-muted-foreground">-</TableCell>
                <TableCell className="text-sm">{cat.sortOrder}</TableCell>
                <TableCell className="text-sm">{subCats(cat.id).length}</TableCell>
                <TableCell>
                  {cat.isHidden
                    ? <Badge className="badge-default text-xs">已禁用</Badge>
                    : <Badge className="badge-success text-xs">正常</Badge>}
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="outline" size="sm" className="h-7 text-xs"
                      onClick={() => handleEditClick(cat)}>
                      <Pencil className="h-3 w-3 mr-1" />编辑
                    </Button>
                    {cat.isHidden ? (
                      <Button variant="outline" size="sm" className="h-7 text-xs text-[#52C41A] border-[#52C41A]/30"
                        onClick={() => handleEnableClick(cat)}
                        disabled={toggleMutation.isPending}>
                        <Eye className="h-3 w-3 mr-1" />启用
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" className="h-7 text-xs text-destructive border-destructive/30"
                        onClick={() => handleDisableClick(cat)}
                        disabled={toggleMutation.isPending}>
                        <EyeOff className="h-3 w-3 mr-1" />禁用
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <AlertDialog open={confirmDialog.open} onOpenChange={open => setConfirmDialog(d => ({ ...d, open }))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmDialog.action === "disable" ? "禁用分类" : "启用分类"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDialog.action === "disable"
                ? `确定禁用分类「${confirmDialog.catName}」？禁用后该分类将在前台需求发布页不再显示，已发布的需求不受影响。`
                : `确定启用分类「${confirmDialog.catName}」？启用后该分类将重新在前台展示。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              className={confirmDialog.action === "disable" ? "bg-destructive hover:bg-destructive/90" : ""}>
              确定{confirmDialog.action === "disable" ? "禁用" : "启用"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
