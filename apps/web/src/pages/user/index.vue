<template>
    <div :id="update" class="flex flex-col md:flex-row w-full justify-between">
        <UserPanel />
        <div class="md:w-4/5">
            <h1 class="text-5xl mb-6 text-orange text-shadow-sm border-b border-blue pb-4">Pastes</h1>
            <PasteLoader v-if="loading" text="Loading pastes..." />
            <div ref="pasteContainer" v-else-if="pastes.length > 0" class="max-h-prose overflow-y-auto" @scroll="loadMorePastes">
                <div v-for="paste in pastes" :key="paste.uuid"
                    class="flex flex-col md:flex-row justify-between content-cetner mr-2 p-2 px-8 mb-4 rounded bg-blue">
                    <a :href="`/paste/${paste.uuid}`">
                        <h3 class="text-2xl font-bold">
                            {{ paste.title }}
                            <span class="text-sm font-normal italic text-gray-500">#{{ paste.uuid }}</span>
                            <font-awesome-icon v-if="paste.isPrivate" :icon="['fas', 'fa-eye-slash']"
                                class="text-sm ml-2 mb-px" />
                            <font-awesome-icon v-if="paste.password" :icon="['fas', 'fa-lock']"
                                class="text-sm ml-2 mb-px" />
                        </h3>
                        <ClientOnly>
                            <p>Created: {{ paste.created }}</p>
                        </ClientOnly>
                    </a>
                    <div class="flex flex-row justify-between">
                        <a class="bg-green flex-1 m-2 rounded p-4 text-center" :href="`/paste/${paste.uuid}?edit=1`">Edit</a>
                        <button class="bg-red-600 flex-1 m-2 rounded p-4 text-center"
                            @click.stop="deletePaste(paste.uuid)">Remove</button>
                    </div>
                </div>
            </div>
            <div class="text-center" v-else>
                <h2 class="text-gray-400">You can create some pastes <a href="/" class="text-green">here</a></h2>
            </div>
        </div>
    </div>
</template>

<script setup>
import { NotificationTypes, useNotificationStore } from "@/store/notification";
import { useUserStore } from "@/store/user";

const userStore = useUserStore()
const notificationStore = useNotificationStore();
let pastes = ref([]);
let nextPageId = ref(undefined);
// only the first load, the list stays visible when it is refreshed
let loading = ref(true);
let loadingMore = ref(false);
let pasteContainer = ref(null);
let update = ref(0);

definePageMeta({
    middleware: ['auth']
});

const deletePaste = (uuid) => notificationStore.addNotification({
    type: NotificationTypes.CONFIRM,
    title: "Delete paste?",
    description: "This action can not be reversed!",
    action: async () => {
        try {
            await $fetch(`/api/paste/${uuid}`, {
                method: "DELETE",
                credentials: "include"
            });
        } catch {
            notificationStore.addNotification({
                type: NotificationTypes.NOTIFICATION,
                title: "Failed to delete the paste",
                description: "Please try again.",
                level: 1
            });
            return;
        }

        // gone before the popup closes, the rest of the list can load later
        pastes.value = pastes.value.filter(paste => paste.uuid !== uuid);
        refreshPastes();
    }
});

const refreshPastes = async () => {
    const res = await $fetch(`/api/user/pastes`, {
        credentials: "include",
        parseResponse: JSON.parse
    });


    pastes.value = res.result.pastes;

    nextPageId.value = res.result.nextPage;

    for (let i = 0; i < pastes.value.length; i++) {
        pastes.value[i].created = (new Date(pastes.value[i].created)).toLocaleDateString();
    }
}

const loadMorePastes = async () => {
    const scrollAm = pasteContainer.value.scrollTop + pasteContainer.value.clientHeight;
    if (nextPageId.value !== undefined && scrollAm > pasteContainer.value.scrollHeight - 20 && !loadingMore.value) {
        loadingMore.value = true;
        try {
            const res = await $fetch(`/api/user/pastes?pageId=${nextPageId.value}`, {
                credentials: "include",
                parseResponse: JSON.parse
            });


            nextPageId.value = res.result.nextPage;

            for (let i = 0; i < res.result.pastes.length; i++) {
                res.result.pastes[i].created = (new Date(res.result.pastes[i].created)).toLocaleDateString();
            }

            pastes.value = pastes.value.concat(res.result.pastes);
        } finally {
            loadingMore.value = false;
        }
    }
}

useHead({
    title: () => userStore.username() ? `Quickpaste | ${userStore.username()}` : "Quickpaste"
});

onMounted(async () => {
    try {
        await refreshPastes();
    } finally {
        loading.value = false;
    }
});
</script>