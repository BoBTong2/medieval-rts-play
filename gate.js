// 비밀번호 입력 화면. 게임 데이터는 암호화된 index.pck.enc로만 올라가 있어, 비밀번호가 맞아야 풀립니다.
// Godot이 index.pck을 요청하면 비밀번호를 받아 푼 내용을 대신 돌려줍니다. (암호화는 seal.mjs)
(function () {
	const ITER = 1000000, STORE = 'medieval-rts-key';
	const normalize = (s) => s.normalize('NFC').toLowerCase().replace(/[\s-]/g, '');
	const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
	const unhex = (s) => new Uint8Array((s.match(/../g) || []).map((x) => parseInt(x, 16)));
	const realFetch = window.fetch.bind(window);

	async function derive(pw, salt) {
		const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalize(pw)), 'PBKDF2', false, ['deriveBits']);
		return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, base, 256);
	}
	async function open(raw, file) {
		const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
		return crypto.subtle.decrypt({ name: 'AES-GCM', iv: file.subarray(16, 28) }, key, file.subarray(28));
	}
	const load = () => { try { return localStorage.getItem(STORE); } catch (e) { return null; } };
	const save = (v) => { try { localStorage.setItem(STORE, v); } catch (e) { /* 저장이 막힌 브라우저에서는 매번 입력 */ } };

	function ask(file) {
		return new Promise((done) => {
			const gate = document.createElement('form');
			gate.id = 'gate';
			gate.innerHTML = '<label for="gate-pw">중세 RTS 비밀번호</label><div><input id="gate-pw" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false"><button>시작</button></div><p role="alert"></p>';
			document.body.appendChild(gate);
			const input = gate.querySelector('input'), button = gate.querySelector('button'), note = gate.querySelector('p');
			input.focus();
			gate.addEventListener('submit', async (e) => {
				e.preventDefault();
				if (button.disabled || !input.value) return;
				button.disabled = true;
				note.textContent = '확인하는 중…';
				try {
					const raw = await derive(input.value, file.subarray(0, 16));
					const data = await open(raw, file);
					save(hex(raw));
					input.blur();
					gate.remove();
					done(data);
				} catch (err) {
					note.textContent = '비밀번호가 맞지 않습니다.';
					button.disabled = false;
					input.select();
				}
			});
		});
	}

	async function unlock() {
		const res = await realFetch('index.pck.enc', { cache: 'no-cache' });
		if (!res.ok) return res;
		const file = new Uint8Array(await res.arrayBuffer());
		let data = null;
		const kept = load();
		if (kept) {
			try { data = await open(unhex(kept), file); } catch (e) { /* 비밀번호가 바뀜: 다시 물어봄 */ }
		}
		data = data || await ask(file);
		return new Response(data, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(data.byteLength) } });
	}

	window.fetch = (what, init) => {
		const url = new URL(typeof what === 'string' ? what : what.url || String(what), location.href);
		return url.pathname.endsWith('/index.pck') ? unlock() : realFetch(what, init);
	};
}());
