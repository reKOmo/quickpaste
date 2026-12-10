<template>
    <Head>
        <Title>Quickpaste</Title>
    </Head>
    <div class="bg-bg min-h-screen flex flex-col">
        <MyNavigation />
        <NotificationsManager />
        <NuxtLayout>
            <NuxtPage />
        </NuxtLayout>
        <Footer class="mt-auto" />
    </div>
</template>

<script setup>
//set session cookie
if (import.meta.server) {
    const key = useCookie("quickpaste_auth", {
        httpOnly: true
    });
    if (key.value === undefined) {
        const res = await fetch(useRuntimeConfig().authServiceAddress + "/keys/generate");
        if (res.ok) {
            const data = await res.json();
            key.value = data.result;
        }
    }
    // pages can't read a new key from the request cookies. Don't use useState here, it would expose the key in HTML
    useRequestEvent().context.authKey = key.value;
}
</script>