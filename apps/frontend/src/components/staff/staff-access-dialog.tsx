"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Form } from "@/components/ui/form";
import { useAccess } from "@/hooks/use-access";
import { useAccessPresets, useUpdateStaffAccess } from "@/hooks/use-staff";
import {
  ACCESS_ACTIONS,
  ACCESS_MODULES,
  AccessAction,
  AccessLevel,
  AccessModule,
  AccessPreset,
  matchAccessPreset,
} from "@/lib/access";
import {
  AccessRuleViolation,
  canEnableAction,
  findAccessRuleViolations,
  toAccessRuleViolations,
  VIOLATION_FIELD,
} from "@/lib/access-rules";
import { ApiError } from "@/lib/api/client";
import { StaffMember } from "@/lib/api/staff";
import { ACCESS_AWARE_APP_VERSION, isAppVersionBelow } from "@/lib/app-version";
import { StaffAccessInput, staffAccessSchema } from "@/lib/schemas/staff";
import { toStaffAccessFormValues } from "@/lib/staff-access-form";
import { AccessPresetChips } from "./access-preset-chips";
import { AccessViolationMessages } from "./access-violation-messages";
import { StaffAccessActionRow } from "./staff-access-action-row";
import { StaffAccessLevelRow } from "./staff-access-level-row";
import { StaffWalletScopeFields } from "./staff-wallet-scope-fields";

const JAMEYA_ONLY_MODULES: readonly AccessModule[] = ["jameyas"];
const JAMEYA_ONLY_ACTIONS: readonly AccessAction[] = ["handOverJameyaPayout"];

function violationsFor(
  violations: readonly AccessRuleViolation[],
  field: AccessModule | AccessAction | null,
) {
  return violations.filter((violation) => VIOLATION_FIELD[violation] === field);
}

export function StaffAccessDialog({ member }: { member: StaffMember }) {
  const t = useTranslations("staff.access");
  const tStaff = useTranslations("staff");
  const [open, setOpen] = useState(false);
  const [serverViolations, setServerViolations] = useState<
    AccessRuleViolation[]
  >([]);
  const { isJameyaEnabled } = useAccess();
  const presets = useAccessPresets({ enabled: open });
  const updateAccess = useUpdateStaffAccess();

  const form = useForm<StaffAccessInput>({
    resolver: zodResolver(staffAccessSchema),
    defaultValues: toStaffAccessFormValues(member),
  });
  const modules = useWatch({ control: form.control, name: "modules" });
  const actions = useWatch({ control: form.control, name: "actions" });
  const walletAccess = useWatch({
    control: form.control,
    name: "walletAccess",
  });

  const profile = { modules, actions };
  const ruleViolations = findAccessRuleViolations(profile);
  const violations = [...new Set([...ruleViolations, ...serverViolations])];
  const activePreset = presets.data
    ? matchAccessPreset(profile, presets.data)
    : member.preset;
  const visibleModules = ACCESS_MODULES.filter(
    (module) => isJameyaEnabled || !JAMEYA_ONLY_MODULES.includes(module),
  );
  const visibleActions = ACCESS_ACTIONS.filter(
    (action) => isJameyaEnabled || !JAMEYA_ONLY_ACTIONS.includes(action),
  );
  const isOnOldApp = isAppVersionBelow(
    member.lastAppVersion,
    ACCESS_AWARE_APP_VERSION,
  );

  function setModuleLevel(module: AccessModule, level: AccessLevel) {
    setServerViolations([]);
    form.setValue(`modules.${module}`, level, { shouldDirty: true });
  }

  function setAction(action: AccessAction, checked: boolean) {
    setServerViolations([]);
    form.setValue(`actions.${action}`, checked, { shouldDirty: true });
  }

  function applyPreset(preset: AccessPreset) {
    if (!presets.data) {
      return;
    }
    setServerViolations([]);
    form.setValue(
      "modules",
      { ...presets.data[preset].modules },
      { shouldDirty: true },
    );
    form.setValue(
      "actions",
      { ...presets.data[preset].actions },
      { shouldDirty: true },
    );
  }

  async function handleSubmit(values: StaffAccessInput) {
    try {
      await updateAccess.mutateAsync({ member, input: values });
      toast.success(t("saved"));
      setOpen(false);
    } catch (error) {
      if (error instanceof ApiError) {
        setServerViolations(toAccessRuleViolations(error.violations));
      }
      toast.error(
        error instanceof ApiError ? error.message : tStaff("genericError"),
      );
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setServerViolations([]);
          form.reset(toStaffAccessFormValues(member));
        }
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline" size="sm" aria-label={t("button")}>
            <ShieldCheck className="size-4" />
            <span className="hidden sm:inline">{t("button")}</span>
          </Button>
        }
      />
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("title", { name: member.name })}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="flex min-h-0 flex-1 flex-col gap-4"
          >
            <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4">
              {isOnOldApp && (
                <Alert>
                  <TriangleAlert />
                  <AlertTitle className="whitespace-normal">
                    {t("oldAppWarning")}
                  </AlertTitle>
                </Alert>
              )}

              <div className="space-y-2">
                <p className="text-sm font-medium">{t("presetsLabel")}</p>
                <AccessPresetChips
                  activePreset={activePreset}
                  isLoading={presets.isLoading}
                  isError={presets.isError}
                  onPick={applyPreset}
                />
              </div>

              <div className="divide-y divide-border">
                {visibleModules.map((module) => (
                  <StaffAccessLevelRow
                    key={module}
                    module={module}
                    value={modules[module]}
                    onChange={(level) => setModuleLevel(module, level)}
                    violations={violationsFor(violations, module)}
                  >
                    {module === "wallets" && modules.wallets !== "HIDDEN" && (
                      <StaffWalletScopeFields
                        control={form.control}
                        scope={walletAccess}
                      />
                    )}
                  </StaffAccessLevelRow>
                ))}
              </div>

              <div className="space-y-1">
                <h3 className="font-heading text-sm font-semibold">
                  {t("sensitiveActions")}
                </h3>
                <div className="divide-y divide-border">
                  {visibleActions.map((action) => (
                    <StaffAccessActionRow
                      key={action}
                      action={action}
                      checked={actions[action]}
                      isAllowed={canEnableAction(profile, action)}
                      onChange={(checked) => setAction(action, checked)}
                      violations={violationsFor(violations, action)}
                    />
                  ))}
                </div>
              </div>

              <AccessViolationMessages
                violations={violationsFor(violations, null)}
              />
            </div>

            <DialogFooter>
              <Button
                type="submit"
                disabled={
                  form.formState.isSubmitting || ruleViolations.length > 0
                }
              >
                {form.formState.isSubmitting && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                {form.formState.isSubmitting ? tStaff("saving") : t("save")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
