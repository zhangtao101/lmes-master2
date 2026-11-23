/**
 * WebSocket 连接封装（uni-app 环境）
 * 参考 vue-vben-admin 的 websocket-util 实现，改用 uni.connectSocket / SocketTask。
 *
 * 能力与参考实现一致：
 * - 按 webSocketType 调用后台接口获取连接地址，其余参数拼接到连接地址上
 * - 心跳保活（收到业务消息自动续期）
 * - 断线重连（获取地址失败、连接异常、非正常关闭时自动重连）
 * - 业务消息防抖回调（50ms），避免高频消息阻塞事件栈
 *
 * 使用方式（页面 Options API 中自行管理生命周期）：
 *   import useWebSocket from '@/common/websocket.js';
 *   onLoad() {
 *     this.ws = useWebSocket((data) => { ...处理消息... }, { webSocketType: 1 }, true);
 *   },
 *   onUnload() {
 *     this.ws && this.ws.close();
 *   }
 */

import request from '/api/request.js';

// WebSocket 连接地址获取接口前缀（与后端工作站服务一致）
const WS_PATH_PREFIX = '/mes-main/';

// 重连间隔时间，单位为毫秒
const RECONNECT_INTERVAL = 5000;
// 心跳检测间隔时间，单位为毫秒
const HEARTBEAT_INTERVAL = 30000;
// 业务消息防抖延迟，单位为毫秒
const MESSAGE_DEBOUNCE_DELAY = 50;

/**
 * 获取 WebSocket 连接地址
 * @param {number|string} webSocketType 连接类型
 * @returns {Promise<string>} 完整的 ws/wss 连接地址
 */
const getWebSocketPath = (webSocketType) => {
	return new Promise((resolve, reject) => {
		request({
			url: `${WS_PATH_PREFIX}workstation/opfunction/getWebSocketPath`,
			method: 'GET',
			data: {
				type: webSocketType
			}
		}).then((resp) => {
			if (resp.code == 200 || resp.code == '200') {
				resolve(resp.data);
			} else {
				reject(new Error(resp.msg || '获取 WebSocket 路径失败'));
			}
		}).catch(reject);
	});
};

// 将参数对象拼接为查询字符串（等效 qs.stringify）
const buildQuery = (params) => {
	return Object.keys(params || {})
		.filter((key) => params[key] !== undefined && params[key] !== null)
		.map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
		.join('&');
};

/**
 * WebSocket 连接封装
 * @param {Function} fun 收到消息时的业务回调，入参为原始消息数据
 * @param {Object} params 连接参数，需包含 webSocketType 用于获取连接地址，其余参数拼接到连接地址上
 * @param {Boolean} autoConnect 是否在创建时立即连接，默认 true；需要手动控制连接时传 false
 * @returns {Object} isConnected 连接状态查询函数、sendMessage 发送消息、close 关闭连接、connect 建立连接
 */
export default function useWebSocket(fun, params = {}, autoConnect = true) {
	// SocketTask 实例的引用，初始值为 null
	let socket = null;
	// 表示 WebSocket 是否连接的状态
	let connected = false;
	// 心跳检测的定时器
	let heartbeatTimer = null;
	// 重连的定时器
	let reconnectTimer = null;
	// 业务消息防抖的定时器
	let funDebounceTimer = null;
	// 标记是否已手动关闭（主动 close 后置为 true，阻止异步 connect 继续创建连接）
	let isClosed = false;

	// 获取 TOKEN（与 api/request.js 的取值方式一致）
	const getToken = () => uni.getStorageSync('auth') || '';

	// 建立 WebSocket 连接的函数
	const connect = () => {
		// 重新连接前复位关闭标记，保证 close 后再次 connect 仍能正常心跳与重连
		isClosed = false;
		// 获取 WebSocket 的连接地址（异步）
		getWebSocketPath(params.webSocketType).then((url) => {
			// 若已手动关闭，不再创建连接，避免连接与定时器泄漏
			if (isClosed) {
				return;
			}
			// 若已存在旧连接，先关闭旧连接，避免重连时旧连接残留
			if (socket) {
				closeSocket();
			}
			// 连接参数拼接到地址上
			const query = buildQuery(params);
			const fullUrl = query ? `${url}${url.indexOf('?') > -1 ? '&' : '?'}${query}` : url;
			// 创建一个新的 WebSocket 连接（不传 success 回调，返回 SocketTask）
			socket = uni.connectSocket({
				url: fullUrl,
				header: {
					'Authorization': getToken()
				}
			});
			// 监听连接打开事件，连接成功后启动心跳
			socket.onOpen(() => {
				connected = true;
				startHeartbeat();
			});
			// 监听消息事件，处理接收到的消息
			socket.onMessage((res) => {
				// 收到业务消息，重置心跳定时器（自动续期，实现"活跃即保活"）
				resetHeartbeat();
				// 业务消息防抖：不要同步直接执行 fun，抛到下一轮事件循环，释放 WebSocket 事件栈
				if (funDebounceTimer) {
					clearTimeout(funDebounceTimer);
				}
				funDebounceTimer = setTimeout(() => {
					try {
						fun(res.data);
					} catch (error) {
						console.error('ws 业务回调执行异常', error);
					}
					funDebounceTimer = null;
				}, MESSAGE_DEBOUNCE_DELAY);
			});
			// 监听连接关闭事件，非手动关闭时启动重连
			socket.onClose(() => {
				connected = false;
				if (!isClosed) {
					startReconnect();
				}
			});
			// 监听连接错误事件，启动重连机制
			socket.onError((error) => {
				console.error('WebSocket error:', error);
				connected = false;
				startReconnect();
			});
		}).catch((error) => {
			// 获取路径失败（如接口异常）：记录日志并启动重连，避免 unhandled rejection
			console.error('获取 WebSocket 路径失败，准备重连', error);
			if (!isClosed) {
				startReconnect();
			}
		});
	};

	// 关闭 SocketTask（不清理定时器与标记，供重连前复用）
	const closeSocket = () => {
		if (socket) {
			socket.close({});
			socket = null;
		}
		connected = false;
	};

	// 发送消息的函数
	const sendMessage = (data) => {
		// 检查 WebSocket 是否处于 OPEN 状态（readyState: 0 CONNECTING / 1 OPEN / 2 CLOSING / 3 CLOSED）
		if (socket && socket.readyState === 1) {
			// 将消息序列化为 JSON 格式并发送
			socket.send({
				data: JSON.stringify(data)
			});
		}
	};

	// 关闭 WebSocket 连接的函数
	const close = () => {
		// 标记为已关闭，阻止异步 connect 竞态下继续创建连接
		isClosed = true;
		// 无论 socket 是否存在，都清除重连、心跳和防抖定时器，避免竞态下定时器泄漏
		clearTimeout(reconnectTimer);
		clearInterval(heartbeatTimer);
		clearTimeout(funDebounceTimer);
		reconnectTimer = null;
		heartbeatTimer = null;
		funDebounceTimer = null;
		// 关闭 WebSocket 连接
		closeSocket();
	};

	// 启动心跳检测的函数
	const startHeartbeat = () => {
		// 若已关闭则不再启动心跳检测，避免定时器泄漏
		if (isClosed) {
			return;
		}
		// 先清除旧的心跳定时器，避免重复启动
		if (heartbeatTimer) {
			clearInterval(heartbeatTimer);
			heartbeatTimer = null;
		}
		// 设置心跳检测定时器
		heartbeatTimer = setInterval(() => {
			// 若已关闭则停止心跳检测
			if (isClosed) {
				clearInterval(heartbeatTimer);
				heartbeatTimer = null;
				return;
			}
			// 检查 WebSocket 是否处于 OPEN 状态
			if (socket && socket.readyState === 1) {
				// 发送心跳消息
				socket.send({
					data: JSON.stringify({
						type: 'heartbeat',
						token: getToken()
					})
				});
			} else {
				// 如果 WebSocket 不处于 OPEN 状态，打印错误日志并关闭连接触发重连
				console.error('Heartbeat failed, closing connection');
				socket = null;
				connected = false;
				startReconnect();
			}
		}, HEARTBEAT_INTERVAL);
	};

	// 重置心跳检测定时器：收到消息时调用，自动续期心跳
	const resetHeartbeat = () => {
		if (heartbeatTimer) {
			clearInterval(heartbeatTimer);
			heartbeatTimer = null;
		}
		// 未关闭时重新启动心跳
		if (!isClosed) {
			startHeartbeat();
		}
	};

	// 启动重连机制的函数
	const startReconnect = () => {
		// 若已关闭则不再重连，避免关闭后仍发起连接
		if (isClosed) {
			return;
		}
		// 清除当前的重连定时器
		clearTimeout(reconnectTimer);
		// 设置一个新的重连定时器
		reconnectTimer = setTimeout(connect, RECONNECT_INTERVAL);
	};

	// 创建时立即建立连接（手动控制连接时传 autoConnect = false）
	if (autoConnect) {
		connect();
	}

	// 返回连接状态、发送消息、关闭连接与建立连接函数
	return {
		isConnected: () => connected,
		sendMessage,
		close,
		connect
	};
}
