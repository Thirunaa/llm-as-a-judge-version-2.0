"use client";

import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import {
  Upload,
  FileText,
  Loader2,
  Trash2,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatBytes } from "@/lib/utils";

interface InstructionDoc {
  id: string;
  name: string;
  content: string;
  mimeType: string | null;
  sizeBytes: number | null;
  createdAt: Date;
}

interface Props {
  slug: string;
  initialDocs: InstructionDoc[];
}

export function InstructionsClient({ slug, initialDocs }: Props) {
  const [docs, setDocs] = useState<InstructionDoc[]>(initialDocs);
  const [isUploading, setIsUploading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [extractingId, setExtractingId] = useState<string | null>(null);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return;
      const file = acceptedFiles[0];

      setIsUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("name", file.name);

        const res = await fetch(`/api/projects/${slug}/instructions`, {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error ?? "Upload failed");
          return;
        }

        const { doc } = await res.json();
        setDocs((prev) => [doc, ...prev]);
        toast.success("Document uploaded and text extracted!");
      } finally {
        setIsUploading(false);
      }
    },
    [slug]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/msword": [".doc"],
      "text/plain": [".txt"],
    },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
    disabled: isUploading,
  });

  async function handleExtractRubric(doc: InstructionDoc) {
    setExtractingId(doc.id);
    try {
      const res = await fetch(`/api/projects/${slug}/instructions/${doc.id}/extract-rubric`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error ?? "Extraction failed");
        return;
      }

      const data = await res.json();
      toast.success(`Extracted ${data.metricsCount} metrics into rubric set "${data.rubricSetName}"!`);
    } finally {
      setExtractingId(null);
    }
  }

  async function handleDelete(docId: string) {
    try {
      const res = await fetch(`/api/projects/${slug}/instructions/${docId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        toast.error("Failed to delete document");
        return;
      }

      setDocs((prev) => prev.filter((d) => d.id !== docId));
      toast.success("Document deleted");
    } catch {
      toast.error("Failed to delete document");
    }
  }

  const mimeLabel: Record<string, string> = {
    "application/pdf": "PDF",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
    "application/msword": "DOC",
    "text/plain": "TXT",
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Instruction Documents</h1>
        <p className="text-muted-foreground mt-1">
          Upload PDF, DOCX, or TXT files. Extract rubrics automatically with AI.
        </p>
      </div>

      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors mb-8 ${
          isDragActive
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/50 hover:bg-muted/30"
        } ${isUploading ? "opacity-50 pointer-events-none" : ""}`}
      >
        <input {...getInputProps()} />
        {isUploading ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Uploading and extracting text…</p>
          </div>
        ) : isDragActive ? (
          <div className="flex flex-col items-center gap-2">
            <Upload className="h-8 w-8 text-primary" />
            <p className="font-medium">Drop the file here</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Upload className="h-8 w-8 text-muted-foreground" />
            <p className="font-medium">Drag & drop a file, or click to browse</p>
            <p className="text-sm text-muted-foreground">PDF, DOCX, TXT — max 10 MB</p>
          </div>
        )}
      </div>

      {/* Document list */}
      {docs.length === 0 ? (
        <Card className="p-8 text-center">
          <FileText className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
          <p className="text-muted-foreground">No documents uploaded yet.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {docs.map((doc) => (
            <Card key={doc.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                    <CardTitle className="text-sm font-medium truncate">{doc.name}</CardTitle>
                    {doc.mimeType && (
                      <Badge variant="outline" className="text-xs shrink-0">
                        {mimeLabel[doc.mimeType] ?? doc.mimeType}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleExtractRubric(doc)}
                      disabled={extractingId === doc.id}
                      className="h-7 text-xs"
                    >
                      {extractingId === doc.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3" />
                      )}
                      Extract Rubric
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDelete(doc.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setExpandedId(expandedId === doc.id ? null : doc.id)}
                    >
                      {expandedId === doc.id ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                  {doc.sizeBytes && <span>{formatBytes(doc.sizeBytes)}</span>}
                  <span>{formatDate(doc.createdAt)}</span>
                  <span>{doc.content.length.toLocaleString()} chars extracted</span>
                </div>
              </CardHeader>

              {expandedId === doc.id && (
                <CardContent className="pt-0">
                  <pre className="text-xs bg-muted rounded-md p-3 max-h-60 overflow-y-auto whitespace-pre-wrap font-mono">
                    {doc.content.substring(0, 3000)}
                    {doc.content.length > 3000 && "\n… (truncated)"}
                  </pre>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
