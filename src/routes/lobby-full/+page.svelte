<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { joinRefusedStore } from '$lib/stores/player';
  import { t } from '$lib/i18n';
</script>

<div class="flex flex-col items-center justify-center gap-y-6 text-center h-full p-4">
  <h1 class="text-3xl text-white font-eight-bit">{$t('lobbyFull.title')}</h1>
  <p class="text-lg text-white font-eight-bit rounded-lg bg-white/10 px-6 py-4 max-w-lg">
    {$t('lobbyFull.text', { max: $joinRefusedStore.max })}
  </p>
  <div class="flex flex-col items-center w-full">
    <button class="btn btn-primary uppercase text-center" onclick={() => goto(resolve('/'))}>
      {$t('lobbyFull.back')}
    </button>
  </div>
</div>
