<template>
  <form class="space-y-4 max-w-sm mx-auto" @submit.prevent="submit">
    <h1 class="text-xl font-semibold">Créer un compte</h1>

    <div class="space-y-1">
      <label class="text-sm font-medium">Nom d'utilisateur</label>
      <input
        v-model.trim="username"
        type="text"
        class="border rounded-sm w-full p-2 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder-gray-500"
        autocomplete="username"
        required
      />
    </div>

    <div class="space-y-1">
      <label class="text-sm font-medium">Email</label>
      <input
        v-model.trim="email"
        type="email"
        class="border rounded-sm w-full p-2 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder-gray-500"
        autocomplete="email"
        required
      />
    </div>

    <div class="space-y-1">
      <label class="text-sm font-medium">Mot de passe</label>
      <input
        v-model="password"
        type="password"
        class="border rounded-sm w-full p-2 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder-gray-500"
        autocomplete="new-password"
        required
      />
      <p class="text-xs text-gray-500 dark:text-gray-400">
        8+ caractères, mélange conseillé (majuscules, chiffres, symboles).
      </p>
    </div>

    <div class="space-y-1">
      <label class="text-sm font-medium">Confirmation mot de passe</label>
      <input
        v-model="confirm"
        type="password"
        class="border rounded-sm w-full p-2 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder-gray-500"
        autocomplete="new-password"
        required
      />
      <p
        v-if="confirm && password !== confirm"
        class="text-xs text-red-600 dark:text-red-400"
      >
        Ne correspond pas.
      </p>
    </div>

    <button
      class="border rounded-sm px-3 py-2 dark:border-gray-700 dark:hover:bg-gray-800"
      :disabled="loading || !canSubmit"
    >
      {{ loading ? "Création…" : "Créer mon compte" }}
    </button>

    <p v-if="error" class="text-sm text-red-600 dark:text-red-400">
      {{ error }}
    </p>
    <p class="text-sm">
      Déjà un compte ?
      <RouterLink to="/login" class="underline"> Se connecter </RouterLink>
    </p>
  </form>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import api from "@/api/http";
import { toast } from "vue-sonner";
import { isAxiosError } from "axios";
import type { FastAPIValidationItem } from "@/types/http";
import { getDetail } from "@/utils/http";

const router = useRouter();
const username = ref(""),
  email = ref(""),
  password = ref(""),
  confirm = ref("");
const canSubmit = computed(
  () => password.value.length > 0 && password.value === confirm.value,
);
const loading = ref(false);
const error = ref("");

type RegisterError = { title: string; message: string };

// FastAPI detail (string or list of validation items) as plain text
function detailText(d: unknown): string {
  if (typeof d === "string") return d;
  if (Array.isArray(d))
    return d
      .map((x) => x.msg ?? "")
      .filter(Boolean)
      .join("\n");
  return "";
}

function isPasswordItem(x: FastAPIValidationItem): boolean {
  return (
    (Array.isArray(x.loc) && x.loc.includes("password")) ||
    /password|mot de passe/i.test(x.msg ?? "")
  );
}

function validationError(detail: unknown): RegisterError {
  const items: FastAPIValidationItem[] = Array.isArray(detail) ? detail : [];
  return {
    title: items.some(isPasswordItem)
      ? "Sécurité du mot de passe"
      : "Champs invalides",
    message: detailText(detail) || "Veuillez corriger les champs.",
  };
}

function registerError(e: unknown): RegisterError {
  const status = isAxiosError(e) ? e.response?.status : undefined;
  const detail = isAxiosError(e) ? getDetail(e.response?.data) : undefined;
  if (status === 422) return validationError(detail);
  if (status === 400)
    return {
      title: "Sécurité du mot de passe",
      message: detailText(detail) || "Mot de passe trop faible.",
    };
  if (status === 409)
    return {
      title: "Inscription impossible",
      message: "Nom d’utilisateur ou email déjà utilisés.",
    };
  return {
    title: "Erreur",
    message: typeof detail === "string" ? detail : "Inscription impossible.",
  };
}

async function submit() {
  if (!canSubmit.value) {
    toast.error("Sécurité du mot de passe", {
      description: "Les mots de passe ne correspondent pas.",
    });
    return;
  }
  error.value = "";
  loading.value = true;
  try {
    await api.post("/auth/register", {
      username: username.value,
      email: email.value,
      password: password.value,
    });
    toast.success("Compte créé. Vérifie ton email (lien valable 24h).");
    router.replace("/login");
  } catch (e: unknown) {
    const { title, message } = registerError(e);
    error.value = message;
    toast.error(title, { description: message });
  } finally {
    loading.value = false;
  }
}
</script>
