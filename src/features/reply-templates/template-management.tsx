"use client";
import { useState } from "react";
import { formatDate } from "@/lib/format-date";
import { messageOf } from "@/lib/error-message";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { ActionDialog } from "@/components/common/action-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader, PageShell } from "@/components/common/page-header";
import { SearchBox } from "@/components/common/search-box";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { AppSelect } from "@/components/ui/app-select";
import { replyTemplateSchema, type ReplyTemplateInput } from "./schema";
import {
  useReplyTemplates,
  useSaveReplyTemplate,
  type ReplyTemplate,
} from "./hooks";


function TemplateEditor({
  id,
  template,
  onClose,
  onSaved,
}: {
  id: string;
  template?: ReplyTemplate;
  onClose: () => void;
  onSaved: () => void;
}) {
  const mutation = useSaveReplyTemplate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ReplyTemplateInput>({
    resolver: zodResolver(replyTemplateSchema),
    defaultValues: {
      title: template?.title ?? "",
      category: template?.category ?? "일반",
      content: template?.content ?? "",
      isActive: template?.is_active ?? true,
    },
  });
  return (
    <ActionDialog
      open
      onClose={onClose}
      pending={mutation.isPending}
      title={template ? "템플릿 편집" : "새 답변 템플릿"}
      description="공용 템플릿을 작성하세요. 비활성화하면 상담원의 선택 목록에서 숨겨집니다."
      body={
        <form
          id="template-editor"
          className="grid gap-3"
          onSubmit={handleSubmit((input) =>
            mutation.mutate(
              { ...input, id, updatedAt: template?.updated_at },
              { onSuccess: onSaved },
            ),
          )}
        >
          <div className="grid gap-2">
            <Label htmlFor="template-title">템플릿 제목</Label>
            <Input
              id="template-title"
              maxLength={80}
              disabled={mutation.isPending}
              {...register("title")}
            />
            {errors.title ? (
              <p role="alert" className="text-sm text-destructive">
                {errors.title.message}
              </p>
            ) : null}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="template-category">분류</Label>
            <Input
              id="template-category"
              maxLength={40}
              placeholder="예: 계정, 결제, 추가 확인"
              disabled={mutation.isPending}
              {...register("category")}
            />
            {errors.category ? (
              <p role="alert" className="text-sm text-destructive">
                {errors.category.message}
              </p>
            ) : null}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="template-content">답변 내용</Label>
            <Textarea
              id="template-content"
              className="min-h-48 text-base leading-7"
              maxLength={4000}
              disabled={mutation.isPending}
              {...register("content")}
            />
            {errors.content ? (
              <p role="alert" className="text-sm text-destructive">
                {errors.content.message}
              </p>
            ) : null}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              disabled={mutation.isPending}
              {...register("isActive")}
            />
            상담원에게 사용 가능하도록 표시
          </label>
          {mutation.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {messageOf(mutation.error)}
            </p>
          ) : null}
        </form>
      }
    >
      <Button
        type="submit"
        form="template-editor"
        disabled={mutation.isPending}
      >
        {mutation.isPending ? "저장 중…" : "템플릿 저장"}
      </Button>
    </ActionDialog>
  );
}

export function TemplateManagement({ profileId }: { profileId: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const search = params.get("search") ?? "";
  const status = ["all", "active", "inactive"].includes(
    params.get("status") ?? "",
  )
    ? params.get("status")!
    : "all";
  const page = Math.max(
    1,
    Math.min(10000, Math.floor(Number(params.get("page")) || 1)),
  );
  const query = useReplyTemplates(profileId, search, status, page);
  const [editor, setEditor] = useState<{
    id: string;
    template?: ReplyTemplate;
  } | null>(null);
  const [notice, setNotice] = useState("");
  function navigate(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => next.set(key, value));
    router.push(`/admin/templates?${next}`);
  }
  return (
    <PageShell>
      <PageHeader
        title="답변 템플릿"
        description="자주 쓰는 안내 문구입니다. 상담원은 답변 작성창에서 템플릿을 불러와 상황에 맞게 고쳐 보냅니다."
        actions={
          <Button
            onClick={() => {
              setNotice("");
              setEditor({ id: crypto.randomUUID() });
            }}
          >
            <Plus className="size-4" aria-hidden="true" />새 템플릿
          </Button>
        }
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBox
          label="템플릿 제목 검색"
          placeholder="템플릿 제목으로 검색"
          value={search}
          onSearch={(value) => navigate({ search: value, page: "1" })}
        />
        <AppSelect
          aria-label="템플릿 상태"
          className="w-full sm:w-40"
          value={status}
          onValueChange={(value) => navigate({ status: value, page: "1" })}
          options={[
            { value: "all", label: "전체 상태" },
            { value: "active", label: "사용 중" },
            { value: "inactive", label: "비활성" },
          ]}
        />
      </div>
      {notice ? (
        <p
          role="status"
          className="text-sm text-success"
        >
          {notice}
        </p>
      ) : null}
      {query.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="템플릿 불러오는 중">
          {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-48 rounded-xl" />)}
        </div>
      ) : query.isError ? (
        <ErrorState title="템플릿을 불러오지 못했습니다." onRetry={() => void query.refetch()} retrying={query.isFetching} />
      ) : !query.data?.items.length ? (
        <EmptyState
          title={search || status !== "all" ? "조건에 맞는 템플릿이 없습니다" : "아직 템플릿이 없습니다"}
          description={search || status !== "all" ? "검색어를 지우거나 상태를 전체로 바꿔 보세요." : "자주 보내는 안내를 새 템플릿으로 등록하면 상담원이 답변 작성창에서 불러올 수 있습니다."}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {query.data.items.map((item) => (
            <article
              key={item.id}
              className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline">{item.category}</Badge>
                <Badge variant={item.is_active ? "success" : "neutral"}>
                  {item.is_active ? "사용 중" : "비활성"}
                </Badge>
              </div>
              <h2 className="font-semibold">{item.title}</h2>
              <p className="line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                {item.content}
              </p>
              <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
                <span className="text-xs text-muted-foreground">
                  최근 수정 <span className="font-mono tabular-nums">{formatDate(item.updated_at)}</span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setNotice("");
                    setEditor({ id: item.id, template: item });
                  }}
                >
                  편집
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
      {query.data ? (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            총 {query.data.total}개
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => navigate({ page: String(page - 1) })}
            >
              이전
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page * 20 >= query.data.total}
              onClick={() => navigate({ page: String(page + 1) })}
            >
              다음
            </Button>
          </div>
        </div>
      ) : null}
      {editor ? (
        <TemplateEditor
          key={editor.id}
          {...editor}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            setNotice("템플릿을 저장했습니다.");
          }}
        />
      ) : null}
    </PageShell>
  );
}
