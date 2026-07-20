"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { User, Building2, ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Logo } from "@/components/shared/logo";
import { TrainerOnboarding } from "@/components/onboarding/trainer-onboarding";
import { IndividualOnboarding } from "@/components/onboarding/individual-onboarding";

export default function OnboardingPage() {
  return (
    <React.Suspense fallback={null}>
      <OnboardingDispatch />
    </React.Suspense>
  );
}

function OnboardingDispatch() {
  const searchParams = useSearchParams();
  const as = searchParams.get("as");

  if (as === "individual") return <IndividualOnboarding />;
  if (as === "trainer") return <TrainerOnboarding />;
  return <OnboardingChooser />;
}

function OnboardingChooser() {
  const router = useRouter();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 py-16">
      <Logo className="mb-10" />
      <div className="w-full max-w-2xl text-center">
        <h1 className="text-display-black text-3xl sm:text-4xl">How will you use Forma?</h1>
        <p className="mt-2 text-muted-foreground">You can always add coaching clients later, or vice versa.</p>
      </div>
      <div className="mt-8 grid w-full max-w-2xl gap-4 sm:grid-cols-2">
        <button onClick={() => router.push("/onboarding?as=individual")} className="group text-left">
          <Card className="hover-lift press-scale h-full border-2 hover:border-lime">
            <CardContent className="p-6">
              <div className="flex size-11 items-center justify-center rounded-xl lime-gradient">
                <User className="size-5 text-lime-foreground" />
              </div>
              <p className="mt-4 text-lg font-extrabold tracking-tight">Just for me</p>
              <p className="mt-1.5 text-sm text-muted-foreground">Train yourself — pick a program, log your workouts, track progress.</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-lime-foreground dark:text-lime">
                Continue <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </CardContent>
          </Card>
        </button>
        <button onClick={() => router.push("/onboarding?as=trainer")} className="group text-left">
          <Card className="hover-lift press-scale h-full border-2 hover:border-foreground/30">
            <CardContent className="p-6">
              <div className="flex size-11 items-center justify-center rounded-xl bg-foreground">
                <Building2 className="size-5 text-background" />
              </div>
              <p className="mt-4 text-lg font-extrabold tracking-tight">I coach clients or run a gym</p>
              <p className="mt-1.5 text-sm text-muted-foreground">Set up your business — clients, programming, payments, and more.</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold">
                Continue <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </CardContent>
          </Card>
        </button>
      </div>
      <Link href="/login" className="mt-8 text-sm font-medium text-muted-foreground hover:text-foreground">
        Already have an account? Sign in
      </Link>
    </div>
  );
}
