<template>
	<view class="ware-house-container">
		<view class="box-body">
			<view class="warehouse-info">
				<view class="header">
					<view class="left">
						<uni-icons type="home" color="#fff" size="18"></uni-icons>
						<text>{{ $t('warehouse.requisition') }}{{formCode}}</text>
					</view>
				</view>
				<view class="scan-input-row">
					<input class="scan-input" v-model="formInput" :placeholder="$t('warehouse.requisitionPlaceholder')"
						@confirm="onFormInputConfirm" />
					<view class="scan-btn" @click="onFormScan">
						<uni-icons type="scan" color="#fff" size="16"></uni-icons>
					</view>
				</view>
				<view class="body-header" v-if="formData.details && formData.details.length > 0">
					<scroll-view class="body-scroll" scroll-x="true">
						<view class="body-table">
							<view class="body-header-row body-header-title">
								<view class="body-header-cell">{{ $t('warehouse.materialCodeLabel') }}</view>
								<view class="body-header-cell">{{ $t('warehouse.materialName') }}</view>
								<view class="body-header-cell">{{ $t('warehouse.lineHouseNumber') }}</view>
								<view class="body-header-cell">{{ $t('warehouse.lineLockNumber') }}</view>
								<view class="body-header-cell">{{ $t('warehouse.lineTotalNumber') }}</view>
								<view class="body-header-cell">{{ $t('warehouse.waitReceiveQty') }}</view>
								<view class="body-header-cell">{{ $t('warehouse.receivedQty') }}</view>
							</view>
							<scroll-view class="body-scroll-y" scroll-y="true">
								<view class="body-header-row" v-for="form in formData.details" :key="form.id">
									<view class="body-header-cell">{{form.materialCode}}</view>
									<view class="body-header-cell">{{form.materialName}}</view>
									<view class="body-header-cell">{{form.lineHouseNumber}}</view>
									<view class="body-header-cell">{{form.lineLockNumber}}</view>
									<view class="body-header-cell">{{form.lineTotalNumber}}</view>
									<view class="body-header-cell">{{form.applyNumber}}</view>
									<view class="body-header-cell">{{form.receiveNumber}}</view>
								</view>
							</scroll-view>
						</view>
					</scroll-view>
				</view>
			</view>

			<view class="warehouse-detail">
				<view class="header">
					<view class="left">
						<uni-icons type="compose"></uni-icons>
						<text class="title">{{ $t('warehouse.outboundDetail') }}</text>
					</view>
				</view>
				<view class="header">
					<view class="left">
						<uni-icons custom-prefix="iconfont" type="icon-tiaoxingma"></uni-icons>
						<text class="label">{{ $t('warehouse.labelColon') }}</text>
					</view>
				</view>
				<view class="scan-input-row">
					<input class="scan-input" v-model="labelInput" :focus="labelFocus"
						:placeholder="$t('warehouse.labelPlaceholder')" @confirm="onLabelInputConfirm" />
					<view class="scan-btn" @click="onLabelScan">
						<uni-icons type="scan" color="#fff" size="16"></uni-icons>
					</view>
				</view>
				<view class="label-info-container" v-for="label in labelList" :key="label.labelCode">
					<view class="label-item">
						<view class="left">
							<text>{{ $t('warehouse.labelCode') }}</text>
							<text class="value">{{label.labelCode}}</text>
						</view>
					</view>
					<view class="label-item">
						<view class="left">
							<text>{{ $t('warehouse.materialCode') }}</text>
							<text class="value">{{label.materialCode }}</text>
						</view>
					</view>
					<view class="label-item">
						<view class="right">
							<text>{{ $t('produce.worksheetoff.materialName') }}</text>
							<text class="value">{{label.materialName }}</text>
						</view>
					</view>
					<view class="label-item">
						<view class="left">
							<text>{{ $t('produce.touliao.supplier') }}</text>
							<text class="value">{{label.manufacturerName }}</text>
						</view>
					</view>
					<view class="label-item">
						<!-- <view class="left">
							<text>{{ $t('warehouse.materialSpec') }}</text>
							<text class="value">--</text>
						</view> -->
						<view class="right">
							<text>{{ $t('produce.touliao.materialUnit') }}</text>
							<text class="value">{{label.unit }}</text>
						</view>
					</view>
					<view class="label-item">
						<view class="left">
							<text>{{ $t('warehouse.packageQty') }}</text>
							<text class="value">{{label.packageNumber }}</text>
						</view>
						<view class="right">
							<text>{{ $t('warehouse.receiveQty') }}</text>
							<uni-number-box :max="label.packageNumber"
								v-model="takeCount[`takecount_${label.labelCode}`]"></uni-number-box>
						</view>
					</view>
					<view class="card-footer">
						<view class="delete-btn" @click="onRemoveLabel(label)">
							<uni-icons type="trash" size="20" color="#fff"></uni-icons>
							<text>{{ $t('warehouse.delete') }}</text>
						</view>
					</view>
				</view>
			</view>
		</view>
		<view class="operator-button">
			<button type="primary" size="mini" @click="onSubmit">{{ $t('common.confirmSubmit') }}</button>
		</view>
	</view>
</template>

<script>
	import material from "/api/warehouse/material.js";
	import {
		OperateType,
		OutType
	} from "/common/enum.js";
	import scanCode from '/common/scan.js';
	import {
		getCodeType
	} from "/common/util.js"

	// 线边仓库位固定值
	const LINE_SIDE_LOCATION = 'KQ056-1';

	// 标签信息查询的出库类型：1 直接出库，2 线边仓发料
	const LABEL_OUT_TYPE_DIRECT = 1;
	const LABEL_OUT_TYPE_LINE_SIDE = 2;

	export default {
		data() {
			return {
				formCode: "",
				formData: {},
				labelList: [],
				takeCount: {},
				formInput: '',
				labelInput: '',
				labelFocus: false,
				// 操作弹窗判定标记：1 需要弹窗选择，-1 不需要弹窗选择
				checkFlag: -1,
				// 每个标签的出库类型：labelCode -> OutType（线边仓发料为 lineEdge）
				labelOutType: {},
				// 每个标签入列时从单据明细扣减的待领取数量：labelCode -> number
				labelDeducted: {}
			}
		},
		onLoad() {
			const _this = this;
			plus.key.addEventListener("keydown", function(e) {
				if (e.keyCode == 102 || e.keyCode == 103 || e.keyCode == 110) {
					uni.$off('scan') // 每次进来先 移除全局自定义事件监听器
					uni.$on('scan', function(code) {
						//扫码成功后的回调，你可以写自己的逻辑代码在这里
						const codeType = getCodeType(code);
						if (codeType == CodeType.KQ) {
							uni.showToast({
								title: this.$t('warehouse.tagInvalid')
							});
						} else if (codeType == CodeType.WL_Label) {
							_this.loadLabelInfo(code);
						} else {
							_this.loadStoreRequisitionInfo(code);
						}
					})
				}
			})
		},
		destroyed: function() {
			plus.key.removeEventListener('keydown');
		},
		methods: {
			loadStoreRequisitionInfo: async function(code) {
				uni.showLoading({
					title: this.$t('warehouse.loading'),
					mask: true
				});
				try {
					this.formCode = code;
					const res = await material.storeRequisitionInfo(this.formCode);
					if (res.code == 200) {
						this.formData = res.data
					} else {
						uni.showToast({
							title: res.msg,
							icon: 'none'
						})
					}
				} finally {
					uni.hideLoading();
				}
			},
			loadLabelInfo: async function(code) {
				await this.handleLabelResult(code);
			},
			// 标签信息处理：先按标签判定操作弹窗，再按选择结果处理
			// skipWindow 为 true 时跳过判定（弹窗中已选择出库方式）
			// outType 为弹窗选择的出库类型，未传时按普通出库处理
			handleLabelResult: async function(code, skipWindow, outType) {
				const _this = this;
				uni.showLoading({
					title: _this.$t('warehouse.loading'),
					mask: true
				});
				try {
					if (!skipWindow) {
						// 根据标签判定操作弹窗：1 表示需要弹窗选择，-1 表示不需要弹窗选择
						const windowRes = await material.checkLabelWindows(code);
						const windowData = (windowRes && windowRes.code == 200 && windowRes.data) ?
							windowRes.data : {};
						_this.checkFlag = windowData.checkFlag != null ? windowData.checkFlag : -1;
						if (_this.checkFlag == 1) {
							// 需要弹窗：由用户选择线边仓调拨、线边仓发料或直接出库
							_this.showOutTypeSelector(code, windowData.labelInfo || {}, {
								lineHouseNumber: windowData.lineHouseNumber,
								lineLockNumber: windowData.lineLockNumber,
								lineTotalNumber: windowData.lineTotalNumber
							});
							return;
						}
					}
					// 线边仓发料传 2，其余（含未弹窗与直接出库）传 1
					const labelOutType = outType === OutType.lineEdge ? LABEL_OUT_TYPE_LINE_SIDE :
						LABEL_OUT_TYPE_DIRECT;
					// 无需弹窗或已选择出库方式：拉取标签信息并入列（与原流程一致）
					const res = await material.getLabelInfo(code, OperateType.materialOut, _this.formCode,
						labelOutType);
					if (res.code == 200) {
						// 记录该标签的出库类型：线边仓发料为 lineEdge，其余为普通出库
						_this.labelOutType[code] = outType || OutType.common;
						// 记录本次入列实际扣减的待领取数量，删除标签时按此值回补
						_this.labelDeducted[code] = 0;
						// 按表格待领取数量限制初始领取数量，并同步扣减表格中的待领取数量
						const detail = (_this.formData.details || []).find(function(d) {
							return d.materialCode === res.data.materialCode;
						});
						if (detail) {
							const applyNumber = Number(detail.applyNumber) || 0;
							if (applyNumber <= 0) {
								// 表格中该料号的待领取数量已为 0：提示并放弃入列
								uni.showToast({
									title: _this.$t('warehouse.waitReceiveEmpty'),
									icon: 'none'
								});
								return;
							}
							const packageNumber = Number(res.data.packageNumber) || 0;
							if (packageNumber >= applyNumber) {
								// 标签数量不小于待领取数量：取待领取数量，表格待领取清零
								_this.takeCount[`takecount_${code}`] = applyNumber;
								_this.labelDeducted[code] = applyNumber;
								detail.applyNumber = 0;
							} else {
								// 标签数量小于待领取数量：取标签数量，表格待领取扣减对应数量
								_this.takeCount[`takecount_${code}`] = packageNumber;
								_this.labelDeducted[code] = packageNumber;
								detail.applyNumber = applyNumber - packageNumber;
							}
						} else {
							// 表格中无该料号：按标签数量入列，不扣减
							_this.takeCount[`takecount_${code}`] = res.data.packageNumber;
						}
						_this.labelList.push(res.data)
					} else {
						uni.showToast({
							title: res.msg,
							icon: 'none'
						})
					}
				} finally {
					uni.hideLoading();
				}
			},
			// 操作选择弹窗：线边仓调拨 / 线边仓发料 / 直接出库
			showOutTypeSelector: function(code, labelInfo, num) {
				const _this = this;
				// 弹窗标题展示线边仓库存：标题:数值
				const stockText = [
					`${_this.$t('warehouse.lineSideAvailable')}:${num.lineHouseNumber || 0}`,
					`${_this.$t('warehouse.lineSideLocked')}:${num.lineLockNumber || 0}`,
					`${_this.$t('warehouse.lineSideTotal')}:${num.lineTotalNumber || 0}`
				].join('  ');
				uni.showActionSheet({
					title: stockText,
					itemList: [_this.$t('warehouse.lineSideTransfer'), _this.$t('warehouse.lineSideIssue'),
						_this.$t('warehouse.directOut')
					],
					success: function(r) {
						if (r.tapIndex === 0) {
							// 线边仓调拨：按标签数量调拨到线边仓
							_this.onLineSideTransfer(code, labelInfo.packageNumber);
						} else if (r.tapIndex === 1) {
							// 线边仓发料：入列并标记为线边仓出库类型
							_this.handleLabelResult(code, true, OutType.lineEdge);
						} else {
							// 直接出库：跳过判定，直接拉取标签信息并入列
							_this.handleLabelResult(code, true, OutType.common);
						}
					}
				});
			},
			// 线边仓调拨：标签码 + 标签数量提交调拨接口
			onLineSideTransfer: function(code, packageNumber) {
				const _this = this;
				material.transfer([{
					labelCode: code,
					number: packageNumber,
					wareLocationCode: LINE_SIDE_LOCATION
				}]).then(function(res) {
					if (res.code == 200) {
						uni.showToast({
							title: res.msg || _this.$t('warehouse.diaoboSuccess'),
							icon: 'success'
						});
					} else {
						uni.showToast({
							title: res.msg || _this.$t('warehouse.diaoboFail'),
							icon: 'none'
						});
					}
				}).catch(function() {
					uni.showToast({
						title: _this.$t('warehouse.diaoboFail'),
						icon: 'none'
					});
				});
			},
			// 领料单扫码
			onFormScan: function() {
				const _this = this;
				scanCode().then((code) => {
					_this.formInput = code;
					_this.loadStoreRequisitionInfo(code);
				}).catch(err => {
					uni.showToast({
						title: this.$t('warehouse.error')
					})
				});
			},
			// 领料单输入框回车确认
			onFormInputConfirm: function() {
				const _this = this;
				setTimeout(function() {
					const code = _this.formInput.trim();
					_this.formInput = '';
					if (code) {
						_this.loadStoreRequisitionInfo(code);
					}
				}, 200);
			},
			// 标签扫码
			onLabelScan: function() {
				const _this = this;
				scanCode().then((code) => {
					_this.labelInput = code;
					_this.loadLabelInfo(code);
				}).catch(err => {
					uni.showToast({
						title: this.$t('warehouse.error')
					})
				});
			},
			// 标签输入框回车确认
			onLabelInputConfirm: function() {
				const _this = this;
				setTimeout(function() {
					const code = _this.labelInput.trim();
					if (code) {
						_this.loadLabelInfo(code).then(function() {
							// 接口调用完成后清空输入框并重新获取焦点
							_this.labelInput = '';
							_this.labelFocus = false;
							_this.$nextTick(function() {
								_this.labelFocus = true;
							});
						});
					}
				}, 200);
			},
			// 删除已入列标签：二次确认后回补待领取数量并清理对应缓存
			onRemoveLabel: function(label) {
				const _this = this;
				if (!label || !label.labelCode) return;
				uni.showModal({
					title: _this.$t('warehouse.confirm'),
					content: _this.$t('warehouse.removeLabelConfirm'),
					success: function(res) {
						if (!res.confirm) return;
						const code = label.labelCode;
						const deducted = Number(_this.labelDeducted[code]) || 0;
						if (deducted > 0) {
							const detail = (_this.formData.details || []).find(function(d) {
								return d.materialCode === label.materialCode;
							});
							if (detail) {
								detail.applyNumber = (Number(detail.applyNumber) || 0) + deducted;
							}
						}
						const currentIndex = _this.labelList.findIndex(function(item) {
							return item.labelCode === code;
						});
						if (currentIndex > -1) {
							_this.labelList.splice(currentIndex, 1);
						}
						delete _this.takeCount[`takecount_${code}`];
						delete _this.labelOutType[code];
						delete _this.labelDeducted[code];
						uni.showToast({
							title: _this.$t('warehouse.delete'),
							icon: 'success'
						});
					}
				});
			},
			onSubmit: async function() {
				const _this = this;
				if (!_this.formCode) {
					uni.showToast({
						title: _this.$t('warehouse.scanFormFirst'),
						icon: 'none'
					});
					return;
				}
				if (!_this.labelList || _this.labelList.length === 0) {
					uni.showToast({
						title: _this.$t('warehouse.addLabelFirst'),
						icon: 'none'
					});
					return;
				}
				const _labelList = [];
				let canSubmit = true;
				this.labelList.forEach(label => {
					if (_this.takeCount[`takecount_${label.labelCode}`] <= 0) {
						canSubmit = false;
						uni.showToast({
							title: this.$t('warehouse.receiveQtyTip')
						})
						return;
					}
					_labelList.push({
						// 线边仓发料的标签按线边仓出库类型提交，其余为普通出库
						outType: _this.labelOutType[label.labelCode] || OutType.common,
						labelCode: label.labelCode,
						number: _this.takeCount[`takecount_${label.labelCode}`]
					})
				});
				if (canSubmit && _labelList.length > 0) {
					uni.showLoading({
						title: this.$t('warehouse.loading'),
						mask: true
					});
					try {
						const res = await material.outForm(this.formCode, _labelList);
						if (res.code == 200) {
							uni.showToast({
								title: this.$t('warehouse.outboundSuccess')
							});
							this.formCode = '';
							this.formData = {};
							this.labelList = [];
							this.takeCount = {};
							this.labelOutType = {};
							this.labelDeducted = {};
						} else {
							uni.showToast({
								title: res.msg
							});
						}
					} finally {
						uni.hideLoading();
					}
				}
			}
		}
	}
</script>

<style lang="less" scoped>
	@import "@/static/styles/warehouse.less";
	@import "@/static/styles/warehouse-common.less";

	.label-info-container {
		.card-footer {
			display: flex;
			justify-content: flex-end;
			margin-top: 16rpx;

			.delete-btn {
				display: flex;
				align-items: center;
				gap: 8rpx;
				padding: 12rpx 32rpx;
				background: linear-gradient(135deg, #ff4d4f 0%, #d9363e 100%);
				border-radius: 32rpx;
				color: #fff;
				font-size: 24rpx;

				&:active {
					transform: scale(0.96);
					opacity: 0.9;
				}
			}
		}
	}

	.scan-input-row {
		display: flex;
		align-items: center;
		padding: 20rpx 30rpx;
		gap: 16rpx;
		background: rgba(255, 255, 255, 0.1);

		.scan-input {
			flex: 1;
			height: 72rpx;
			padding: 0 24rpx;
			background: #fff;
			border-radius: 12rpx;
			font-size: 28rpx;
			border: 2rpx solid #e8eaf0;
		}

		.scan-btn {
			width: 72rpx;
			height: 72rpx;
			background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
			border-radius: 12rpx;
			display: flex;
			align-items: center;
			justify-content: center;
			flex-shrink: 0;
		}
	}

	.body-header {
		padding: 20rpx 30rpx;
		margin-top: 20rpx;
		background: #fff;

		// 横向滚动：表格总宽超出屏幕时可左右滑动
		.body-scroll {
			width: 100%;
			white-space: nowrap;

			.body-table {
				display: inline-block;
				min-width: 100%;
			}

			// 竖向滚动：明细行超出最大高度时可上下滑动
			.body-scroll-y {
				max-height: 480rpx;
			}
		}

		.body-header-row {
			display: flex;
			padding: 16rpx 0;
			border-bottom: 1rpx solid #f0f0f0;

			&:last-child {
				border-bottom: none;
			}

			&.header-row {
				background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
				border-radius: 12rpx;
				margin-bottom: 8rpx;

				.body-header-cell {
					color: #fff;
					font-weight: bold;
				}
			}
		}

		.body-header-cell {
			flex: 1;
			min-width: 200rpx;
			text-align: center;
			font-size: 26rpx;
			color: #333;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;

			&:first-child {
				text-align: left;
			}

			&:last-child {
				text-align: right;
			}
		}
	}
</style>