import request from '/api/request.js';
const prefixUrl = '/mes-wms/'

export default {
	// 根据领料单获取对应的线边仓上下架明细（formCode 支持 主单号-序号 形式，取主单号匹配）
	// 返回明细数组：labelCode 标签编号（新方案下架按分配记录展开，一标签一行；未分配/上架明细可能为 null）、
	// batchCode 批次号、materialCode 料号、materialName 料名、manufacturerName 生产厂家、
	// number 数量（下架为该标签分配量）、finishFlag（下架：1已领取/-1未领取；未分配明细按取货记录判定）、
	// currentStorageCode 取货位置/当前储位、currentWareAreaName 库区名称、
	// labelLocationType 位置类型（1车间线边仓料架可领 2产线锁定线边仓 3已出库无库存 4已下发待上架 0未知）
	getByFormCode: (formCode) => {
		return request({
			url: `${prefixUrl}wms/linehouse/enout/getByformCode`,
			method: "GET",
			data: {
				formCode
			}
		});
	},
	// 上/下架校验
	checkLabelCode: (formCode, labelCode, storageCode) => {
		return request({
			url: `${prefixUrl}wms/linehouse/enout/checkLabelCode`,
			method: "GET",
			data: {
				formCode,
				labelCode,
				storageCode
			}
		});
	},
	// 确认上架
	insert: (formCode, labelCodes, materialCode, storageCode, opZnFlag) => {
		return request({
			url: `${prefixUrl}wms/linehouse/enout/insert`,
			method: "POST",
			data: {
				formCode,
				labelCodes,
				materialCode,
				storageCode,
				opZnFlag
			}
		});
	},
	// 货架取货（下架）
	getOutLabel: (formCode, labelCodes, storageCode, opZnFlag) => {
		return request({
			url: `${prefixUrl}wms/linehouse/enout/getOutLabel`,
			method: "POST",
			data: {
				formCode,
				labelCodes,
				storageCode,
				opZnFlag
			}
		});
	},
	// 智能货架取货亮灯
	getOutLight: (formCode, storageCode) => {
		return request({
			url: `${prefixUrl}wms/linehouse/enout/getOutLight`,
			method: "GET",
			data: {
				formCode,
				storageCode
			}
		});
	},
	// 智能货架上架亮灯
	getInLight: (formCode, storageCode) => {
		return request({
			url: `${prefixUrl}wms/linehouse/enout/getInLight`,
			method: "GET",
			data: {
				formCode,
				storageCode
			}
		});
	},
	// 手动关闭电子料架事务连接（storageCode：料架编号）
	closeLink: (storageCode) => {
		return request({
			url: `${prefixUrl}wms/linehouse/enout/closeLink`,
			method: "GET",
			data: {
				storageCode
			}
		});
	},
	// 获取上下架待执行任务清单（opType：上架传 1，下架传 -1；formCode：单据号筛选条件，可为空）
	listToDoTask: (opType, formCode) => {
		return request({
			url: `${prefixUrl}wms/linehouse/enout/listToDoTask`,
			method: "GET",
			data: {
				opType,
				formCode
			}
		});
	}
}
