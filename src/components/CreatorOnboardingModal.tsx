"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { makeAvatarDataUrl } from "@/lib/auth/prepare-profile-photo";
import { authClient } from "@/lib/auth-client";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Briefcase as BriefcaseBusiness, Check, ImageSquare as ImagePlus, CircleNotch as Loader2, Plus, Trash as Trash2, UserCircle as UserRound, X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Step = 1 | 2 | 3 | 4;

interface Service {
  id?: string;
  name: string;
  description: string;
  category: string;
  defaultRate: number;
  currency: "KES" | "USD" | "EUR";
  rates?: Record<string, number>;
}

interface ProfileData {
  name: string;
  handle: string;
  bio: string;
  website: string;
  location: string;
  avatarUrl: string;
}

interface BusinessData {
  businessName: string;
  phone: string;
  kraPin: string;
  vatRegistered: boolean;
  vatNumber: string;
  currency: "KES" | "USD" | "EUR";
  depositPercentage: string;
  whtRate: string;
}

interface StepInfo {
  number: Step;
  title: string;
  description: string;
}

const STEPS: StepInfo[] = [
  { number: 1, title: "Profile", description: "Your public identity on the platform" },
  { number: 2, title: "Services", description: "What you offer to clients" },
  { number: 3, title: "Business", description: "Billing, tax, and payment details" },
  { number: 4, title: "Finish", description: "Review and enter the dashboard" },
];

const QUICK_ADD_SERVICES: [string, string, string][] = [
  ["Photography", "Photography", "Portrait, event, commercial photography"],
  ["Videography", "Videography", "Video production and editing"],
  ["Photo Editing", "Post-production", "Retouching, color grading, culling"],
  ["Drone", "Aerial", "Aerial photography and videography"],
];

export default function CreatorOnboardingModal({
  isOpen,
  onClose,
  onComplete,
  onDismiss,
}: {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
  onDismiss?: () => void;
}) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const user = session?.user ?? null;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);

  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [profile, setProfile] = useState<ProfileData>({
    name: "",
    handle: "",
    bio: "",
    website: "",
    location: "",
    avatarUrl: "",
  });
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [services, setServices] = useState<Service[]>([{ name: "", description: "", category: "", defaultRate: 0, currency: "KES" }]);
  const [business, setBusiness] = useState<BusinessData>({
    businessName: "",
    phone: "",
    kraPin: "",
    vatRegistered: false,
    vatNumber: "",
    currency: "KES",
    depositPercentage: "50",
    whtRate: "5",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [handleStatus, setHandleStatus] = useState<"checking" | "available" | "taken" | null>(null);
  const [suggestedHandle, setSuggestedHandle] = useState<string>("");

  useEffect(() => {
    if (!user?.name) return;
    const base = user.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const suggestion = `${base}${Math.floor(Math.random() * 9000 + 1000)}`;
    setSuggestedHandle(suggestion);
    setProfile((p) => ({ ...p, handle: suggestion, name: user.name }));
  }, [user]);

  useEffect(() => {
    stepHeadingRef.current?.focus({ preventScroll: true });
  }, [currentStep]);

  useEffect(() => {
    if (!profile.handle) return;
    const timeout = setTimeout(async () => {
      setHandleStatus("checking");
      try {
        const res = await fetch(`/api/users/check-handle?handle=${encodeURIComponent(profile.handle)}`);
        if (res.ok) {
          const data = await res.json();
          setHandleStatus(data.available ? "available" : "taken");
        }
      } catch {
        setHandleStatus(null);
      }
    }, 300);
    return () => clearTimeout(timeout);
  }, [profile.handle]);

  const updateProfile = (key: keyof ProfileData, value: string) => {
    setProfile((p) => ({ ...p, [key]: value }));
  };

  const updateService = (index: number, key: keyof Service, value: string | number) => {
    setServices((s) => s.map((svc, i) => (i === index ? { ...svc, [key]: value } : svc)));
  };

  const updateServiceRate = (index: number, key: string, value: number) => {
    setServices((s) => s.map((svc, i) => i === index ? { ...svc, rates: { ...svc.rates, [key]: value } } : svc));
  };

  const toggleServiceRate = (index: number, key: string) => {
    setServices((s) => s.map((svc, i) => {
      if (i !== index) return svc;
      const next = { ...svc, rates: { ...svc.rates } };
      if (next.rates[key] !== undefined) {
        delete next.rates[key];
      } else {
        next.rates[key] = 0;
      }
      return next;
    }));
  };

  const addService = () => {
    setServices((s) => [...s, { name: "", description: "", category: "", defaultRate: 0, currency: "KES" }]);
  };

  const removeService = (index: number) => {
    if (services.length <= 1) return;
    setServices((s) => s.filter((_, i) => i !== index));
  };

  const quickAddService = (name: string, category: string, description: string) => {
    setServices((s) => {
      if (s.some((svc) => svc.name === name)) return s;
      return [...s, { name, description, category, defaultRate: 0, currency: "KES" }];
    });
  };

  const updateBusiness = (key: keyof BusinessData, value: string | number | boolean) => {
    setBusiness((b) => ({ ...b, [key]: value }));
  };

  const chooseAvatar = async (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPEG, PNG, or WebP image under 5 MB.");
      return;
    }
    setAvatarBusy(true);
    setError(null);
    try {
      setAvatarUrl(await makeAvatarDataUrl(file));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to edit that image.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const skipBusiness = () => {
    setBusiness({ businessName: "", phone: "", kraPin: "", vatRegistered: false, vatNumber: "", currency: "KES", depositPercentage: "50", whtRate: "5" });
    setCurrentStep(4);
  };

  const skipToFinish = () => {
    setCurrentStep(4);
  };

  const dismissOnboarding = async () => {
    try {
      await fetch("/api/onboarding/dismiss", { method: "POST" });
    } finally {
      onDismiss?.();
      onClose();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const sections = {
        1: { section: "profile", name: profile.name.trim(), handle: profile.handle.trim(), bio: profile.bio, website: profile.website, location: profile.location, avatarUrl: avatarUrl || undefined },
        2: { section: "services", services: services.filter((service) => service.name).map(({ name, description, category, defaultRate, currency }) => ({ name, description, category, defaultRate, currency })) },
        3: { section: "business", business: { ...business } },
        4: { section: "finish" },
      } satisfies Record<Step, unknown>;
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sections[currentStep]),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data?.error || "Unable to save onboarding.");
      }
      if (currentStep < 4) setCurrentStep((s) => (s + 1) as Step);
      else { onComplete?.(); onClose(); }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent scrollable className="w-[calc(100%-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>Sign in required</DialogTitle>
            <DialogDescription>Please sign in to continue setting up your creator workspace.</DialogDescription>
          </DialogHeader>
          <Button type="button" onClick={() => router.push("/sign-in")}>Go to sign in</Button>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        showCloseButton={false}
        wide
        aria-describedby="creator-onboarding-description"
        className="flex h-[100dvh] max-h-[100dvh] w-[calc(100%-1rem)] max-w-none flex-col overflow-hidden rounded-none border-border bg-background p-0 text-foreground md:h-[min(90dvh,900px)] md:max-h-[900px] md:w-[calc(100%-3rem)] md:max-w-[1120px] md:rounded-2xl"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Creator setup · {STEPS[currentStep - 1].title}</DialogTitle>
          <DialogDescription id="creator-onboarding-description">Step {currentStep} of {STEPS.length}: {STEPS[currentStep - 1].description}</DialogDescription>
        </DialogHeader>
        <div className="flex h-full min-h-0 flex-col bg-background text-foreground">
          <header className="z-20 shrink-0 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
            <div className="flex min-h-14 items-center justify-between gap-2 px-4 py-2 sm:px-6 sm:py-3 lg:px-8">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">K</div>
                  <span className="text-sm font-semibold">KIPSMTHN</span>
                </div>
                <div className="flex min-w-0 items-center gap-1 sm:gap-2">
                  <span className="hidden text-sm text-muted-foreground sm:block">Creator setup</span>
                  {currentStep < 4 && <Button type="button" variant="ghost" size="sm" onClick={dismissOnboarding} disabled={saving} className="min-h-10">Skip for now</Button>}
                  <Button type="button" variant="ghost" size="icon" aria-label="Close onboarding" onClick={dismissOnboarding} disabled={saving} className="pointer-coarse:size-11">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="grid min-w-0 lg:grid-cols-[260px_minmax(0,1fr)]">
              <aside className="hidden min-w-0 border-r border-border bg-muted/20 px-5 py-7 lg:block lg:px-6">
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">Setup</p>
                <h1 className="mt-2 text-xl font-semibold tracking-tight">Build your workspace.</h1>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Complete the essentials first, then add business details when you&apos;re ready.</p>
                <div className="mt-7 space-y-1">
                  {STEPS.map((step) => (
                    <div key={step.number} aria-current={step.number === currentStep ? "step" : undefined} className={`flex min-w-0 items-center gap-3 rounded-lg px-3 py-2.5 ${step.number === currentStep ? "bg-primary/10" : ""}`}>
                      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${step.number <= currentStep ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                        {step.number < currentStep ? <Check className="h-4 w-4" /> : step.number}
                      </div>
                      <div className="min-w-0">
                        <p className={`truncate text-sm font-medium ${step.number <= currentStep ? "text-foreground" : "text-muted-foreground"}`}>{step.title}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{step.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </aside>
              <section className="min-w-0 px-4 py-4 pb-6 sm:px-6 sm:py-6 md:px-8 lg:px-10 lg:py-8">
                <div className="mx-auto max-w-3xl">
                  <div className="mb-5 sm:mb-7">
                    <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">Step {currentStep} of {STEPS.length}</p>
                    <h2 ref={stepHeadingRef} tabIndex={-1} className="mt-2 text-2xl font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:text-3xl">{STEPS[currentStep - 1].title}</h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{STEPS[currentStep - 1].description}</p>
                  </div>
                  <div className="mb-5 flex gap-2 sm:mb-7" aria-label={`Progress: step ${currentStep} of ${STEPS.length}`}>
                    {STEPS.map((step) => (
                      <div key={step.number} className={`h-1.5 flex-1 rounded-full ${step.number <= currentStep ? "bg-primary" : "bg-muted"}`} />
                    ))}
                  </div>

                  <form onSubmit={handleSubmit} className="min-w-0">
                    {currentStep === 1 && (
                      <div>
                        <div className="flex items-start gap-3 sm:items-center sm:gap-4">
                          <button type="button" onClick={() => fileInputRef.current?.click()} className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-primary/10" aria-label="Upload profile photo">
                            {avatarUrl ? <Image src={avatarUrl} alt="Your profile" fill unoptimized className="object-cover" /> : <ImagePlus className="mx-auto h-6 w-6 text-primary" />}
                            <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-[9px] font-medium text-primary-foreground opacity-0 transition group-hover:opacity-100">Change photo</span>
                          </button>
                          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void chooseAvatar(file); event.target.value = ""; }} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium">Profile image</p>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">Upload your own photo. It is automatically cropped square and saved to your creator profile.</p>
                            <div className="mt-2 flex gap-2">
                              {avatarUrl && <button type="button" onClick={() => setAvatarUrl(null)} className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"><X className="h-3 w-3" />Remove</button>}
                              {avatarBusy && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />Editing...</span>}
                            </div>
                          </div>
                        </div>

                        <div className="mt-8"><label htmlFor="name" className="text-sm font-medium">Display name</label><Input id="name" type="text" value={profile.name} onChange={(e) => updateProfile("name", e.target.value)} placeholder="Your name" className="mt-2 h-12 w-full rounded-xl border border-border px-4 text-sm outline-none focus:border-ring focus:ring-4 focus:ring-ring/30" /></div>

                        <div className="mt-5"><label htmlFor="handle" className="text-sm font-medium">Username</label><div className="relative mt-2"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">@</span><Input id="handle" type="text" value={profile.handle} onChange={(e) => updateProfile("handle", e.target.value)} placeholder={suggestedHandle || "your-username"} autoComplete="username" className={`h-12 w-full rounded-xl border bg-background pl-8 pr-28 text-sm outline-none focus:ring-4 focus:ring-ring/30 ${handleStatus === "taken" ? "border-destructive/60 focus:border-destructive" : handleStatus === "available" ? "border-emerald-600/60 focus:border-emerald-600" : "border-border focus:border-ring"}`} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium">{handleStatus === "checking" && "Checking..."}{handleStatus === "available" && <span className="text-emerald-700 dark:text-emerald-400">Available</span>}{handleStatus === "taken" && <span className="text-destructive">Taken</span>}</span></div><p className="mt-2 text-xs text-muted-foreground">Choose your own username. Only letters, numbers, hyphens, and underscores are allowed.</p></div>

                        <div className="mt-5"><label htmlFor="bio" className="text-sm font-medium">Bio</label><Textarea id="bio" value={profile.bio} onChange={(e) => updateProfile("bio", e.target.value)} placeholder="Tell clients what you create..." rows={4} className="mt-2 w-full resize-none rounded-xl border border-border px-4 py-3 text-sm outline-none focus:border-ring focus:ring-4 focus:ring-ring/30" /></div>
                        <div className="mt-5"><label htmlFor="website" className="text-sm font-medium">Website <span className="text-xs font-normal text-muted-foreground">Optional</span></label><Input id="website" type="url" value={profile.website} onChange={(e) => updateProfile("website", e.target.value)} placeholder="https://yourwebsite.com" className="mt-2 h-12 w-full rounded-xl border border-border px-4 text-sm outline-none focus:border-ring focus:ring-4 focus:ring-ring/30" /></div>
                        <div className="mt-5"><label htmlFor="location" className="text-sm font-medium">Location <span className="text-xs font-normal text-muted-foreground">Optional</span></label><Input id="location" type="text" value={profile.location} onChange={(e) => updateProfile("location", e.target.value)} placeholder="Nairobi, Kenya" className="mt-2 h-12 w-full rounded-xl border border-border px-4 text-sm outline-none focus:border-ring focus:ring-4 focus:ring-ring/30" /></div>
                      </div>
                    )}

                    {currentStep === 2 && (
                      <div>
                        <div className="flex gap-3">
                          <BriefcaseBusiness className="h-5 w-5 shrink-0 text-primary" />
                          <div>
                            <p className="text-sm font-medium">Add the services you sell</p>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">Quickly add common services, then edit their details.</p>
                          </div>
                        </div>
                        <div className="mt-6">
                          <p className="text-sm font-medium">Quick add</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {QUICK_ADD_SERVICES.map(([name, category, description]) => (
                              <button key={name} type="button" disabled={saving} onClick={() => quickAddService(name, category, description)} className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium ${services.some(s => s.name === name) ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary hover:text-primary"}`}>
                                <Plus className="h-3.5 w-3.5" />{name}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="mt-6 space-y-5">
                          {services.map((service, index) => (
                            <div key={service.id || `service-${index}`} className="rounded-2xl border border-border p-5">
                              <div className="flex items-center justify-between">
                                <p className="text-sm font-medium">Service {index + 1}</p>
                                {services.length > 1 && (
                                  <button type="button" onClick={() => removeService(index)} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
                                    <Trash2 className="h-3.5 w-3.5" />Remove
                                  </button>
                                )}
                              </div>
                              <label className="mt-4 block text-sm font-medium">Service name
                                <Input value={service.name} onChange={(e) => updateService(index, "name", e.target.value)} placeholder="Photography" className="mt-2 h-12 w-full rounded-xl border border-border px-4 text-sm outline-none focus:border-ring" />
                              </label>
                              <label className="mt-4 block text-sm font-medium">Description <span className="text-xs font-normal text-muted-foreground">Optional</span>
                                <Textarea value={service.description} onChange={(e) => updateService(index, "description", e.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-border px-4 py-3 text-sm outline-none focus:border-ring" />
                              </label>
                              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <label className="text-sm font-medium">Category
                                  <Input value={service.category} onChange={(e) => updateService(index, "category", e.target.value)} placeholder="Photography" className="mt-2 h-12 w-full rounded-xl border border-border px-4 text-sm outline-none" />
                                </label>
                                <label className="text-sm font-medium">Default rate
                                  <div className="mt-2 flex min-w-0 flex-col gap-2 xs:flex-row">
                                  <Select value={service.currency} onValueChange={(value) => updateService(index, "currency", value)}>
                                    <SelectTrigger className="w-full xs:w-24">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="KES">KES</SelectItem>
                                      <SelectItem value="USD">USD</SelectItem>
                                      <SelectItem value="EUR">EUR</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <Input type="number" min="0" value={service.defaultRate} onChange={(e) => updateService(index, "defaultRate", e.target.value)} placeholder="25000" className="h-12 min-w-0 w-full flex-1 rounded-xl border border-border px-4 text-sm" />
                                  </div>
                                </label>
                              </div>
                              <div className="mt-4">
                                <p className="text-sm font-medium">Rate options</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {(["fullDay", "halfDay", "hourly"] as const).map((key) => (
                                    <div key={key} className="flex items-center gap-2">
                                      <button type="button" onClick={() => toggleServiceRate(index, key)} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${service.rates?.[key] !== undefined ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"}`}>
                                        {key === "fullDay" ? "Full Day" : key === "halfDay" ? "Half Day" : "Hourly"}
                                      </button>
                                      {service.rates?.[key] !== undefined && (
                                        <Input type="number" min="0" value={service.rates[key] || ""} onChange={(e) => updateServiceRate(index, key, Number(e.target.value))} placeholder="Amount" className="h-9 w-24 rounded-lg border border-border px-2 text-sm" />
                                      )}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <button type="button" onClick={addService} className="mt-5 inline-flex h-11 items-center rounded-xl border border-border px-4 text-sm font-medium">
                          <Plus className="mr-2 h-4 w-4" />Add another service
                        </button>
                      </div>
                    )}

                    {currentStep === 3 && (
                      <div>
                        <div className="rounded-2xl bg-muted/40 p-4">
                          <p className="text-sm font-medium">Business details</p>
                          <p className="mt-1 text-xs leading-5 text-muted-foreground">These details help prepare your quoting, invoicing, and payment workflows.</p>
                        </div>
                        <label className="mt-6 block text-sm font-medium">Business name <span className="text-xs font-normal text-muted-foreground">Optional</span>
                          <Input value={business.businessName} onChange={(e) => updateBusiness("businessName", e.target.value)} placeholder="Your studio or business name" className="mt-2 h-12 w-full rounded-xl border border-border px-4 text-sm" />
                        </label>
                        <div className="mt-5 grid gap-5 sm:grid-cols-2">
                          <label className="text-sm font-medium">Phone
                            <Input value={business.phone} onChange={(e) => updateBusiness("phone", e.target.value)} placeholder="+254..." className="mt-2 h-12 w-full rounded-xl border border-border px-4 text-sm" />
                          </label>
                          <label className="text-sm font-medium">KRA PIN
                            <Input value={business.kraPin} onChange={(e) => updateBusiness("kraPin", e.target.value.toUpperCase())} placeholder="A000000000X" className="mt-2 h-12 w-full rounded-xl border border-border px-4 text-sm uppercase" />
                          </label>
                        </div>
                        <div className="mt-5 rounded-2xl border border-border p-4">
                          <label className="flex cursor-pointer items-center justify-between">
                            <div>
                              <p className="text-sm font-medium">VAT registered</p>
                              <p className="mt-1 text-xs text-muted-foreground">Enable if your business is VAT registered.</p>
                            </div>
                            <input type="checkbox" checked={business.vatRegistered} onChange={(e) => updateBusiness("vatRegistered", e.target.checked)} className="h-4 w-4" />
                          </label>
                          {business.vatRegistered && (
                            <label className="mt-4 block text-sm font-medium">VAT number
                              <Input value={business.vatNumber} onChange={(e) => updateBusiness("vatNumber", e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-border px-4 text-sm" />
                            </label>
                          )}
                        </div>
                        <div className="mt-5 grid gap-5 sm:grid-cols-3">
                          <label className="text-sm font-medium">Currency
                            <Select value={business.currency} onValueChange={(value) => updateBusiness("currency", value)}>
                              <SelectTrigger className="mt-2 w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="KES">KES</SelectItem>
                                <SelectItem value="USD">USD</SelectItem>
                                <SelectItem value="EUR">EUR</SelectItem>
                              </SelectContent>
                            </Select>
                          </label>
                          <label className="text-sm font-medium">Deposit %
                            <Input type="number" min="0" max="100" value={business.depositPercentage} onChange={(e) => updateBusiness("depositPercentage", Number(e.target.value))} className="mt-2 h-12 w-full rounded-xl border border-border px-4 text-sm" />
                          </label>
                          <label className="text-sm font-medium">WHT rate
                            <Select value={String(business.whtRate)} onValueChange={(value) => updateBusiness("whtRate", Number(value))}>
                              <SelectTrigger className="mt-2 w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="0">0%</SelectItem>
                                <SelectItem value="5">5%</SelectItem>
                                <SelectItem value="20">20%</SelectItem>
                              </SelectContent>
                            </Select>
                          </label>
                        </div>
                        <button type="button" onClick={skipBusiness} disabled={saving} className="mt-6 text-sm font-medium text-muted-foreground hover:text-muted-foreground">
                          Skip business details for now
                        </button>
                      </div>
                    )}

                    {currentStep === 4 && (
                      <div>
                        <div className="flex flex-col items-center py-8 text-center">
                          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                            <Check className="h-7 w-7 text-primary" />
                          </div>
                          <h3 className="mt-6 text-2xl font-semibold">You&apos;re ready to go.</h3>
                          <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">Your creator profile and services are set up. Continue building your workspace from the dashboard.</p>
                        </div>
                        <div className="space-y-3">
                          <div className="flex items-center gap-3 rounded-2xl border border-border p-4">
                            <UserRound className="h-4 w-4 text-primary" />
                            <div>
                              <p className="text-sm font-medium">Profile</p>
                              <p className="text-xs text-muted-foreground">@{profile.handle || suggestedHandle}</p>
                            </div>
                            <Check className="ml-auto h-4 w-4 text-primary" />
                          </div>
                          <div className="flex items-center gap-3 rounded-2xl border border-border p-4">
                            <BriefcaseBusiness className="h-4 w-4 text-primary" />
                            <div>
                              <p className="text-sm font-medium">Services</p>
                              <p className="text-xs text-muted-foreground">{services.filter(s => s.name).length} service{services.filter(s => s.name).length === 1 ? "" : "s"} added</p>
                            </div>
                            <Check className="ml-auto h-4 w-4 text-primary" />
                          </div>
                        </div>
                        <button type="button" onClick={skipToFinish} disabled={saving} className="mt-6 w-full text-sm font-medium text-muted-foreground hover:text-muted-foreground">
                          Skip remaining setup
                        </button>
                      </div>
                    )}

                    {error && <div className="mt-6 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive">{error}</div>}
                    <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-border bg-background/95 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-6 sm:mt-8 sm:flex-row sm:items-center sm:px-6 sm:pt-5 md:-mx-8 md:px-8 lg:-mx-10 lg:px-10">
                      <div>{currentStep > 1 && <Button type="button" onClick={() => { setError(null); setCurrentStep((currentStep - 1) as Step); }} disabled={saving} variant="ghost" className="min-h-11"><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>}</div>
                      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:gap-3">
                        <Button type="submit" disabled={saving || avatarBusy} className="min-h-11">
                          {saving ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...
                            </>
                          ) : currentStep === 4 ? (
                            <>
                              Enter dashboard<ArrowRight className="ml-2 h-4 w-4" />
                            </>
                          ) : (
                            <>
                              Continue<ArrowRight className="ml-2 h-4 w-4" />
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </form>
                </div>
              </section>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}