import { useEffect, useState } from "react";
import { Server, ShieldCheck } from "lucide-react";
import { API_BASE_URL, API_V1_PREFIX, parkingApi } from "@/api/client";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

export function SettingsPage() {
  const [health, setHealth] = useState<{
    online: boolean;
    service?: string;
  }>({ online: false });

  useEffect(() => {
    parkingApi
      .getHealth()
      .then((res) => setHealth({ online: res.status === "ok", service: res.service }))
      .catch(() => setHealth({ online: false }));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Settings
        </h2>
        <p className="text-sm text-slate-500">
          Runtime frontend configuration and backend connectivity diagnostics.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-[#2563EB]" />
              <CardTitle>Backend Connection</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-500">Status</span>
              <Badge tone={health.online ? "green" : "red"}>
                {health.online ? "Connected" : "Unreachable"}
              </Badge>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-500">Service Name</span>
              <span className="font-medium text-slate-800">
                {health.service ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-500">API Base URL</span>
              <code className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-800">
                {API_BASE_URL}
              </code>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">API Prefix</span>
              <code className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-800">
                {API_V1_PREFIX}
              </code>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
              <CardTitle>System Policies & Attribution</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-slate-600">
            <p>
              <strong>Timezone Policy:</strong> Backend stores all entry, exit,
              and payment timestamps in UTC and displays them in your local
              browser timezone.
            </p>
            <p>
              <strong>Fee Authority:</strong> All parking durations and charges
              are computed exclusively by the FastAPI backend.
            </p>
            <p>
              <strong>Banner Image Attribution:</strong>{" "}
              <em>Underground parking 3.jpg</em> via Wikimedia Commons, licensed
              under CC BY-SA 4.0.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
