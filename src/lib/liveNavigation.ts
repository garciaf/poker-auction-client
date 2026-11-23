import { goto, } from '$app/navigation';
import { resolve } from '$app/paths';
import { browser } from '$app/environment';
import socket from '$lib/socket';
import { playerStore, lotsStore, shopStore, updateJokerStatus, bonusStore, notifications, silentAuctionStore, tableStore, voteStore, setOpenAuction, joinRefusedStore } from '$lib/stores/player';
// @ts-ignore
import { gameStore, loadingMessage } from '$lib/stores/player';

class LiveNavigation {
  constructor() {
    this.onRefresh();

    socket?.on('change-screen', (data) => {
      if (data.screen === 'loading') {
        loadingMessage.set({ message: data.message || "Loading..." });
        goto(resolve('/loading'));
      } else if (data.screen === 'open-auction') {
        setOpenAuction(data);
        goto(resolve('/bid'));
      } else if (data.screen === 'silent-auction' || data.screen === 'unique-auction') {
        silentAuctionStore.set({
          unique: data.screen === 'unique-auction',
          minBid: data.min_bid ?? 1,
          error: data.error || '',
          at: Date.now()
        });
        goto(resolve('/silent-bid'));
      } else if (data.screen === 'vote-auction') {
        voteStore.set({ cards: data.cards || [], error: data.error || '', at: Date.now() });
        goto(resolve('/vote'));
      } else if (data.screen === 'dutch-auction') {
        goto(resolve('/offer'));
      } else if(data.screen === 'finance') {
        const { bonus } = data
        bonusStore.set({ amount: bonus })
        goto(resolve('/finance'));

      } else if (data.screen === 'card-select') {
        lotsStore.set({ cards: data.cards || [], count: data.count || 1 });
        goto(resolve('/card-select'));
      } else if (data.screen === 'hole-cards') {
        const hole_cards = data.hole_cards || [];
        const jokers = data.jokers || []
        playerStore.update(current => ({ ...current, hole_cards, jokers }));
        goto(resolve('/hole-cards'));
      } else if (data.screen === 'shop') {
        const jokers = data.jokers || []
        shopStore.set({ jokers: jokers })
        goto(resolve('/shop'))
      }
    });

    // Open auction: a bid was taken, the phone raises over the new top bid.
    socket?.on('current-bid', (data) => {
      setOpenAuction(data);
    });

    socket?.on('update-finance', (data) => {
      playerStore.update(current => ({ ...current, balance: data.balance || 0 }));
    });

    socket?.on('allowed-joker', (data) => {
      const { joker } = data;
      
      updateJokerStatus(joker.key, true)
    });
    
    socket?.on('forbid-joker', (data) => {
      const { joker } = data;
      
      updateJokerStatus(joker.key, false)
    });

    socket?.on('update-community-cards', (data) => {
      tableStore.set({ cards: data.cards || [] });
    });

    socket?.on('update-jokers', (data) => {
      playerStore.update(current => ({ ...current, jokers: data.jokers || [] }));
    })

    socket?.on('player-joined-lobby', (data) => {
      const { name, id, color, tag, avatar } = data;
      playerStore.update(state => ({...state, id, color}));

      goto(resolve('/waiting-room')); // ✅ SvelteKit navigation
  });

    // The table is full: the game didn't seat this phone. Stop trying to get
    // back into that lobby and say why.
    socket?.on('join-refused', (data) => {
      joinRefusedStore.set({ reason: data?.reason || 'full', max: data?.max || 8 });
      socket?.leaveLobby();
      goto(resolve('/lobby-full'));
    });

    socket?.on('update-player', (data) => {
      console.log('Updating player data:', data);
      const { id, lobbyId, name, balance, color, rounds_won, hole_cards, jokers } = data;
      playerStore.set({
        id,
        lobbyId: lobbyId || null,
        name: name || '',
        color: color || '',
        rounds_won: rounds_won || 0,
        balance: balance || 0,
        hole_cards: hole_cards || [],
        jokers: jokers || []
      });
    });

    // Handle full player state sync on reconnect
    socket?.on('update-player-state', (data) => {
      console.log('Syncing full player state on reconnect:', data);
      const { id, name, balance, color, rounds_won, hole_cards, jokers } = data;
      playerStore.update(current => ({
        ...current,
        id: id || current.id,
        name: name || current.name,
        color: color || current.color,
        rounds_won: rounds_won ?? current.rounds_won,
        balance: balance ?? current.balance,
        hole_cards: hole_cards || current.hole_cards,
        jokers: jokers || current.jokers
      }));
    });

    socket?.on('update-players-list', (data) => {
      gameStore.set({ players: data.players });
    });

    socket?.on('new-message', (data) => {
      notifications.update((n) => {
        n.push({
          message: data.message,
          author: data.author,
          card: data.card,
        });
        return n;
      });

      if (data.card) return;

      setTimeout(() => {
        notifications.update((n) => n.filter((notif) => notif.message !== data.message));
      }, 3000);
    });
  }

  onRefresh() {
    if (!browser) return;

    const navEntries = performance.getEntriesByType("navigation");
    // @ts-ignore
    const navType = navEntries[0]?.type || performance.navigation?.type;

    if (navType === "reload") {
      // @ts-ignore
      socket.emit('player-reconnected', { message: 'Page was refreshed' });
    }

    if (sessionStorage.getItem('refreshing') === 'true') {
      sessionStorage.removeItem('refreshing');
    }

    window.addEventListener('beforeunload', () => {
      sessionStorage.setItem('refreshing', 'true');
    });
  }
}

let liveNavigation = null;

if (browser) {
  liveNavigation = new LiveNavigation();
}

export default liveNavigation;
