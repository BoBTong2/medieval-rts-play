// 게임 화면을 브라우저 메뉴에 가려지지 않은, 실제로 보이는 영역에 맞춥니다.
// Godot은 매 프레임 window.innerWidth/innerHeight로 캔버스 크기를 정하므로 그 값을 바꿔 줍니다.
(function () {
	const vv = window.visualViewport;
	const root = document.documentElement;
	if (vv) {
		const realW = window.innerWidth, realH = window.innerHeight;
		Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => Math.round(vv.width * vv.scale) || realW });
		Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => Math.round(vv.height * vv.scale) || realH });
	}
	let last = '';
	function place() {
		// 화면을 돌리거나 메뉴가 나타날 때 페이지가 밀려 올라가 있으면 제자리로
		if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
		const zoomed = vv && vv.scale > 1.01;
		const x = vv && !zoomed ? vv.offsetLeft : 0, y = vv && !zoomed ? vv.offsetTop : 0;
		const now = [x, y, window.innerWidth, window.innerHeight].join();
		if (now !== last) {
			last = now;
			root.style.setProperty('--x', x + 'px');
			root.style.setProperty('--y', y + 'px');
			root.style.setProperty('--w', window.innerWidth + 'px');
			root.style.setProperty('--h', window.innerHeight + 'px');
		}
		requestAnimationFrame(place);   // iOS Safari는 메뉴가 바뀔 때 resize를 빠뜨리는 경우가 있어 매 프레임 확인
	}
	place();

	const full = () => document.fullscreenElement || document.webkitFullscreenElement;
	const request = root.requestFullscreen || root.webkitRequestFullscreen;
	window.rts = {
		// 이미 홈 화면 아이콘으로 열려 메뉴가 없는 상태인지
		isApp: () => navigator.standalone === true || (!full() && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches),
		// 브라우저가 전체 화면을 지원하면 켜거나 끄고 true, 아이폰처럼 지원하지 않으면 false
		toggleFullscreen: () => {
			if (/iPhone|iPod/.test(navigator.userAgent) || !request || !(document.fullscreenEnabled || document.webkitFullscreenEnabled)) return false;
			const quiet = (p) => p && p.catch && p.catch(() => {});
			if (full()) {
				quiet((document.exitFullscreen || document.webkitExitFullscreen).call(document));
			} else {
				const p = request.call(root, { navigationUI: 'hide' });
				if (p && p.then) quiet(p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')));
			}
			return true;
		},
	};
}());
