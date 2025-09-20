declare type IPlayerOptions = {
	[propName: string]: any;
	id?: string;
	el?: HTMLElement;
	url?: any;
	domEventType?: "default" | "touch" | "mouse";
	nullUrlStart?: boolean;
	width?: number | string;
	height?: number | string;
	fluid?: boolean;
	fitVideoSize?: "fixWidth" | "fixHeight" | "fixed";
	videoFillMode?: "auto" | "fillHeight" | "fillWidth" | "fill" | "cover";
	volume?: number | {
		[propName: string]: any;
	};
	autoplay?: boolean;
	autoplayMuted?: boolean;
	loop?: boolean;
	isLive?: boolean;
	zoom?: number;
	videoInit?: boolean;
	poster?: string | {
		[propName: string]: any;
	};
	isMobileSimulateMode?: "mobile" | "pc";
	defaultPlaybackRate?: number;
	execBeforePluginsCall?: () => any;
	allowSeekAfterEnded?: boolean;
	enableContextmenu?: boolean;
	closeVideoClick?: boolean;
	closeVideoDblclick?: boolean;
	closePlayerBlur?: boolean;
	closeDelayBlur?: boolean;
	leavePlayerTime?: number;
	closePlayVideoFocus?: boolean;
	closePauseVideoFocus?: boolean;
	closeFocusVideoFocus?: boolean;
	closeControlsBlur?: boolean;
	topBarAutoHide?: boolean;
	videoAttributes?: {
		[propName: string]: any;
	};
	startTime?: number;
	seekedStatus?: "play" | "pause" | "auto";
	miniprogress?: boolean;
	disableSwipeHandler?: () => any;
	enableSwipeHandler?: () => any;
	ignores?: Array<"cssfullscreen" | "screenshot" | "pip" | "miniscreen" | "keyboard" | "download" | "playbackrate" | "time" | "definition" | "error" | "fullscreen" | "loading" | "mobile" | "pc" | "play" | "poster" | "progress" | "replay" | "start" | "volume" | string>;
	inactive?: number;
	lang?: string;
	controls?: boolean | {
		[propName: string]: any;
	};
	marginControls?: boolean;
	fullscreenTarget?: HTMLElement;
	screenShot?: boolean | {
		[propName: string]: any;
	};
	rotate?: boolean | {
		[propName: string]: any;
	};
	pip?: boolean | {
		[propName: string]: any;
	};
	download?: boolean | {
		[propName: string]: any;
	};
	mini?: boolean | {
		[propName: string]: any;
	};
	cssFullscreen?: boolean | {
		[propName: string]: any;
	};
	keyShortcut?: boolean;
	presets?: any[];
	plugins?: any[];
	playbackRate?: number | number[] | {
		[propName: string]: any;
	};
	definition?: {
		[propName: string]: any;
		list: Array<IDefinition>;
		defaultDefinition?: IDefinition["definition"];
	};
	playsinline?: boolean;
	customDuration?: number;
	timeOffset?: number;
	icons?: {
		[propName: string]: string | HTMLElement | (() => HTMLElement | string);
	};
	i18n?: Array<any>;
	tabindex?: number;
	thumbnail?: {
		urls: Array<string>;
		pic_num: number;
		col: number;
		row: number;
		height?: number;
		width?: number;
	};
	videoConfig?: {
		[propName: string]: any;
	};
	commonStyle?: {
		progressColor?: string;
		playedColor?: string;
		cachedColor?: string;
		sliderBtnStyle?: {
			[propName: string]: any;
		};
		volumeColor?: string;
	};
};
/**
 * @brief mobile端交互配置。
 */
export interface IMobileConfig {
	/**
	 * @brief 是否禁用手势，手势包括：
	 * - 水平手势滑动快进/快退
	 * - 左侧手势滑动调节亮度
	 * - 右侧手势滑动调节音量（iOS不可用）
	 * @default false
	 */
	disableGesture?: boolean;
	/**
	 * @brief 是否启用水平手势处理，水平手势快进/快退
	 * @default false
	 */
	gestureX?: boolean;
	/**
	 * @brief 是否启用垂直手势处理，默认不启用, 垂直手势包括屏幕右侧和屏幕左侧，默认左侧调节亮度，右侧调节音量，左右范围比例通过scopeL和scopeR设置
	 * @default false
	 */
	gestureY?: boolean;
	/**
	 * @brief 左侧手势范围比例，取值0-1
	 * @default 0.25
	 */
	scopeL?: number;
	/**
	 * @brief 右侧手势范围，取值0-1
	 * @default 0.25
	 */
	scopeR?: number;
	/**
	 * @brief 是否启用左侧调暗功能，因为web端无法调用系统的亮度，这个功能实际使用透明蒙层实
	 * @default true
	 */
	darkness?: boolean;
	/**
	 * @brief 播放器可调节的最大暗度，即蒙层最大透明度
	 * @default 0.6
	 */
	maxDarkness?: number;
	/**
	 * @brief 是否启用上下渐变阴影，即在播放器在激活时上下范围内有阴影
	 * - normal 上下阴影
	 * - none 无阴影
	 * - top 仅上阴影
	 * - bottom 仅下阴影
	 * @default normal
	 */
	gradient?: "normal" | "none" | "top" | "bottom";
	/**
	 * @brief 是否在touchMove事件触发时（即手势滑动时）同时更新播放器的currentTime, 在手势移动过程中，不会直接调用播放器的快进快退，在toucheEnd的时候再设置
	 * @default false
	 */
	isTouchingSeek?: boolean;
	/**
	 * @brief 手势滑动的最小步伐，单位px，即滑动距离超过多少算作滑动，以减少不必要的滑动手势事件触发
	 * @default 5
	 */
	miniMoveStep?: number;
	/**
	 * @brief 长按快进倍速
	 * @default 2
	 */
	pressRate?: number;
	/**
	 * @brief 是否禁用时间预览雪碧图面板
	 * @notice 前提需要配置进度条预览雪碧图 thumbnail
	 * @default true
	 */
	disableActive?: boolean;
	/**
	 * @brief 是否禁用时间进度条，即拖动时不展示mini进度条
	 * @default false
	 */
	disableTimeProgress?: boolean;
	/**
	 * @brief 手势拖动的时候是否隐藏控制栏
	 * @default true
	 */
	hideControlsActive?: boolean;
	/**
	 * @brief 手势结束时隐藏控制栏
	 * @default false
	 */
	hideControlsEnd?: boolean;
	/**
	 * @brief 滑动播放器区域快进/快退时，播放器区域对应的时长，即完整滑过播放器所对应的时长，单位ms
	 * @default 360000
	 */
	moveDuration?: number;
	/**
	 * @brief 是否关闭双击切换暂停/播放的能力，同closeVideoDblclick
	 * @default false
	 */
	closedbClick?: boolean;
	/**
	 * @brief 禁用长按倍速调整
	 * @default true
	 */
	disablePress?: boolean;
	/**
	 * @brief 是否禁用快进/快退的时候按钮提示
	 * @default false
	 */
	disableSeekIcon?: boolean;
}

/** {zh}
 * @list Options
 * @kind property
 * @brief 播放器实例化配置。
 */
/** {en}
 * @brief Player instantiation configuration.
 */
export interface IPlayerConfig extends IPlayerOptions {
	/** {zh}
	 * @brief 是否是直播，默认为false
	 * @default false
	 * @hidden
	 */
	/** {en}
	 * @hidden
	 */
	isLive?: boolean;
	/** {zh}
	 * @brief 播放器容器 ID。播放器将被插入在该容器中。
	 * @default -
	 * @listtip `id` 和 `root` 参数需至少传入 1 个。如果都传入，则优先使用 `root` 参数。
	 */
	id?: string;
	/** {zh}
	 * @brief 播放器容器 DOM 元素。VePlayer 将被插入该容器中。
	 * @notes `id`和`root`参数至少传入 1 个。
	 * @default -
	 * @listtip `id` 和 `root` 参数需至少传入 1 个。如果都传入，则优先使用 `root` 参数。
	 */
	root?: HTMLElement;
	/** {zh}
	 * @brief 视频播放地址。
	 * @default -
	 */
	url?: Url;
	/** {zh}
	 * @brief 视频点播服务中的视频 ID。推荐填写，以方便跟踪该视频的播放质量。您将音视频上传至视频点播服务后，可通过以下方式获取 `Vid`：
	 *
	 *        - 在视频点播控制台获取。
	 *        - 通过 [GetMediaList](https://www.volcengine.com/docs/4/69205) 接口获取 `Vid`。
	 *        - 如果您设置了媒资上传完成的回调事件，会在 [FileUploadComplete](https://www.volcengine.com/docs/4/4655) 中返回 `Vid`。
	 * @default -
	 */
	vid?: string;
	/** {zh}
	 * @brief Vid 播放配置项。应用服务端需通过 `vid` 生成临时临时播放 Token，下发给客户端。
	 * @type {IPlayAuthTokenConfig}
	 * @memberof IPlayerConfig
	 */
	getVideoByToken?: IPlayAuthTokenConfig;
	/** {zh}
	 * @brief 视频加密类型
	 * @default -
	 */
	drmType?: EDRMTYPE;
	/** {zh}
	 * @brief 私有加密会话id
	 */
	encryptSessionId?: string;
	/**
	 * @brief 视频为加密视频时的密钥KeyId，对应{@link https://www.volcengine.com/docs/4/2918 GetPlayInfo} 接口返回的PlayInfoList项中的 PlayAuthId
	 * @default -
	 */
	playAuthId?: string;
	/** {zh}
	 * @brief 私有加密播放的加密密钥，对应{@link https://www.volcengine.com/docs/4/2918 GetPlayInfo} 接口返回的PlayInfoList项中的 PlayAuth
	 */
	playAuth?: string;
	/** {zh}
	 * @brief 视频格式。取值如下：
	 *        - `mp4`
	 *        - `hls`
	 *        - `dash`
	 *        - `flv`
	 * @listtip 如果 `url` 参数取值中不包含文件格式后缀，则 `streamType` 必填。
	 */
	streamType?: "mp4" | "hls" | "dash" | "rtm" | "flv";
	/** {zh}
	 * @brief 播放器宽度。可传入数字或者 CSS `width` 属性值。如为数字，单位为 px。
	 * @default 100%
	 */
	width?: number | string;
	/** {zh}
	 * @brief 播放器高度。可传入数字或者 CSS `width` 属性值。如为数字，单位为 px。
	 * @default 100%
	 */
	height?: number | string;
	/** {zh}
	 * @brief 默认起播音量。取值范围为 [0,1]。
	 * @default 0.6
	 */
	volume?: number;
	/** {zh}
	 * @brief 是否开启自动播放。取值如下：
	 *        - `true`：是
	 *        - `false`：否
	 * @default false
	 * @notes 受限制于浏览器策略，自动播放不一定能成功，取决于浏览器环境、用户行为、浏览器配置等，详细参考自动播放 @link https://www.volcengine.com/docs/4/68693#%E8%87%AA%E5%8A%A8%E6%92%AD%E6%94%BE
	 * @listtip 受限于浏览器策略，自动播放不一定能成功，取决于浏览器环境、用户行为、浏览器配置等。详情请参考[自动播放](https://www.volcengine.com/docs/4/68693#%E8%87%AA%E5%8A%A8%E6%92%AD%E6%94%BE)。
	 */
	autoplay?: boolean;
	/** {zh}
	 * @brief 视频封面图配置。
	 */
	poster?: string | IPoster;
	/** {zh}
	 * @brief 是否开启静音自动播放。取值如下：
	 *        - `true`：开启静音自动播放。
	 *        - `false`：关闭静音自动播放。
	 *  @default false
	 */
	autoplayMuted?: boolean;
	/** {zh}
	 * @brief 是否开启降级静音自动播放。开启后，有声音自动播放失败时，会降级成静音自动播放。取值如下：
	 *        - `true`：开启降级静音自动播放
	 *        - `false`：关闭降级静音自动播放
	 * @default false
	 */
	enableDegradeMuteAutoplay?: boolean;
	/** {zh}
	 * @brief 启用微信jsBridge方式的自动播放，默认不开启
	 *  - `true`：是，降级
	 *  - `false`：否，不降级
	 * @default false
	 * @hidden
	 */
	/** {en}
	 * @hidden
	 */
	enableWxJsBridgeAutoplay?: boolean;
	/** {zh}
	 * @brief 是否开启任意用户行为触发自动播放。开启后，第一次用户的任意点击可以触发播放器的自动播放。取值如下：
	 *        - `true`：开启
	 *        - `false`：不开启
	 * @default false
	 */
	enableUserActionAutoplay?: boolean;
	/** {zh}
	 * @brief 是否开启循环播放。取值如下：
	 *        - `true`：开启循环播放。
	 *        - `false`：关闭循环播放。
	 *  @default false
	 */
	loop?: boolean;
	/** {zh}
	 * @brief 默认起播倍速。可设为 `0.5`、`0.75`、`1`、`1.5`、`2`。
	 * @default 1
	 */
	defaultPlaybackRate?: number;
	/** {zh}
	 * @brief 界面语言。取值如下：
	 *        - `zh` 或 `zh-cn`
	 *        - `en`
	 *        - `jp`
	 *        - `zh-hk`
	 * @default zh
	 */
	lang?: "zh" | "zh-cn" | "en" | "jp" | "zh-hk";
	/** {zh}
	 * @brief 多语言词典。可设置每个语种的词典，例如：
	 *        ```javascript
	 *        { zh: { PIP: '画中画' }, en: { PIP: 'pip' }}
	 *        ```
	 * @notes
	 * @see 了解更多，请参见{@link https://www.volcengine.com/docs/6469/127529 默认词典}。
	 * @listtip 了解更多，请参见[默认词典](https://www.volcengine.com/docs/6469/127529)。
	 */
	languages?: {
		[key: string]: Record<string, any>;
	};
	/** {zh}
	 * @brief 画中画配置。
	 * @default PC: {position: 'controlsRight', index: 2.5, showIcon: true}; mobile：false
	 * @notes 画中画功能由浏览器提供，如果本身浏览器不支持，即使有该配置也不显示画中画按钮
	 * @listtip 画中画功能由浏览器提供。如果浏览器不支持，即使传入此配置也不会显示画中画按钮。
	 */
	pip?: IPIPConfig | boolean;
	/** {zh}
	 * @brief 全屏配置。
	 * @default {position: 'controlsRight', index: 0, rotateFullscreen: false, useCssFullscreen: false, target: null, switchCallback: null, disable: false, needBackIcon: false }
	 */
	fullscreen?: IFullscreenConfig;
	/** {zh}
	 * @breif 是否总是显示清晰度切换控件，即只有一个清晰度时也显示清晰度切换控件
	 * @default false
	 * @brief 是否总是显示清晰度切换控件，即只有单个清晰度时也显示清晰度切换控件。
	 */
	alwaysShowDefinition?: boolean;
	/** {zh}
	 * @breif url对应视频的清晰度文案，仅`alwaysShowDefinition`为`true`时有效
	 * @default HD
	 * @listtip 仅 `alwaysShowDefinition` 为 `true` 时有效。
	 * @brief `url` 参数对应视频的清晰度文案。
	 */
	definitionText?: string;
	/** {zh}
	 * @brief `url` 参数对应视频的清晰度文案的多语言 key，对应参数 `languages` 中的文案。
	 * @default -
	 * @listtip 仅 `alwaysShowDefinition` 为 `true` 时有效，优先级高于 `definitionText`。
	 */
	definitionTextKey?: string;
	/** {zh}
	 * @brief 视频编码格式。
	 * @notes 在已知视频编码方式的情况下推荐传入，以方便日志分析
	 * @listtip - 在已知视频编码方式的情况下推荐传入，以便日志分析。
	 *          - 在 `useSoftDecoding` 参数为 `true`（开启 H.265 兼容降级模式）时，建议传入，可提升软解初始效率。
	 */
	codec?: ICodecType;
	/** {zh}
	 * @brief 点播服务所在区域，影响服务接口的请求域名
	 * @default cn
	 * @notes 火山引擎海外区域播放时请填写'mya'
	 */
	/** {en}
	 * @brief The area where the on-demand service is located affects the service interface and log reporting.
	 * @default sg
	 */
	region?: TRegionType;
	/** {zh}
	 * @brief 用户所在区域，影响日志请求的上报服务及动态依赖拉取的域名
	 * @default cn
	 * @notes 如果是海外用户，播放时请填写'mya'
	 */
	/** {en}
	 * @brief The region where the user is located, the domain name that affects the reporting service of the log request and the dynamic dependency pull
	 * @default sg
	 */
	userRegion?: TRegionType;
	/** {zh}
	 * @brief 插件加载的路径。您可从 [SDK 离线包](https://www.volcengine.com/docs/4/67077#%E5%BC%95%E5%85%A5%E4%BE%9D%E8%B5%96)中获取插件，然后将插件文件放置于应用服务器上，再在初始化播放器时指定插件地址。
	 * @default https://lf-unpkg.volccdn.com/obj/vcloudfe/sdk/@volcengine/veplayer/${version}/plugin
	 * @notes 可将插件文件夹置于业务方服务器上，指定插件的地址即可
	 */
	/** {en}
	 * @brief plug loading public path, used to specify the loading path of the plug-in, or the local file service to load the plug-in
	 * @default https://sf-unpkg.bytepluscdn.com/obj/byteplusfe-sg/sdk/@byteplus/veplayer/${version}/plugin
	 * @notes can place the plug-in folder on the business server and specify the address of the plug-in.
	 */
	pluginPublicPath?: string;
	/**
	 * @brief 起播时间，单位为秒。
	 * @default 0
	 */
	startTime?: number;
	/** {zh}
	 * @brief 是否启用内联播放模式。`playsinline` 属性是 HTML5 视频标签的一个属性，用于指定视频是否应在页面文档内播放。
	 *        - `true`：启用内联播放模式，表示视频将在页面文档内播放。
	 *        - `false`：禁用内联播放模式。</br>
	 * @listtip 此参数仅在在移动端生效。此参数取值为 `true` 时，会在初始化 `video` 或 `audio` 对象的时候，将 `playsinline`、`webkit-playsinline`、`x5-playsinline` 三个属性设置为 `true`，请参考 [New Policies for iOS](https://webkit.org/blog/6784/new-video-policies-for-ios/) 了解内联播放模式相关知识。iOS 上内联播放模式的支持情况如下：
	 *          - iOS 10 及以上系统 Safari 浏览器支持配置内联播放模式。
	 *          - iOS 10 以下系统 Safari 浏览器不支持配置内联播放模式，默认播放即进入系统全屏。
	 * @default true
	 */
	playsinline?: boolean;
	/** {zh}
	 * @brief `video` 标签扩展属性。播放器初始化时会设置在 `videoElement` 或 `audioElement` 对象上。请参考 [HTMLMediaElement](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement#properties) 查看支持的属性。
	 * @default 无
	 */
	videoAttributes?: Partial<HTMLVideoElement>;
	/** {zh}
	 * @brief 是否启用流式布局。启用流式布局后，播放器会根据屏幕宽度进行自适应调整，以确保在不同屏幕尺寸上都能呈现良好的显示效果。取值如下：
	 *        - `true`：启用流式布局
	 *        - `false`：停用流式布局
	 * @listtip 启用流式布局时，播放器的宽高比与 `width` 和 `height` 的取值有关，具体如下：
	 *          - 如果 `width` 和 `height` 是 `Number` 类型，则按照其数值计算播放器宽高比。
	 *          - 如果 `width` 和 `height` 不是 `Number` 类型，默认使用 16:9 比例。
	 * @default false
	 */
	fluid?: boolean;
	/** {zh}
	 * @brief 尺寸适配方式。在视频资源初始化之后，根据获取到的 `videoWidth` 和 `videoHeight` 的值对播放器容器宽高比进行调整。取值如下：
	 *        - `fixed`: 保持容器宽高比，不进行适配。
	 *        - `fixWidth`: 保持容器宽度，仅适配高度。
	 *        - `fixHeight`: 保持容器高度，仅适配宽度。
	 * @default fixed
	 */
	fitVideoSize?: "fixWidth" | "fixHeight" | "fixed";
	/** {zh}
	 * @brief 视频画面填充模式，等同于设置{@link https://developer.mozilla.org/en-US/docs/Web/CSS/object-fit CSS object-fit}属性。取值如下：
	 *        - `auto`: 使用浏览器默认的视频画面填充模式，注意设置此值时，在视频的宽高与播放器容器的宽高不匹配时会出现黑边。
	 *        - `fill`: 拉伸视频以填充播放器容器，等同于设置 CSS `object-fit: fill`，注意设置此值时，视频画面会被被拉伸变形。
	 *        - `cover`: 保持视频宽高比的同时填充整个播放器容器，等同于设置 CSS `object-fit: cover`，注意设置此值时，视频画面会被被部分裁剪。
	 *        - `fillWidth`: 填充宽度，高度溢出则裁剪高度，当播放器容器宽高比小于视频的宽高比，等同于设置CSS `object-fit: cover`。
	 *        - `fillHeight`: 填充高度，宽度溢出则裁剪宽度，当播放器容器宽高比大于视频的宽高比，等同于设置CSS `object-fit: cover`。
	 * @default auto
	 */
	videoFillMode?: "auto" | "fillHeight" | "fillWidth" | "fill" | "cover";
	/** {zh}
	 * @brief 是否开启画面和控制栏分离模式。开启时，控制栏将会常驻，与视频画面不重叠。
	 *        - `true`：开启
	 *        - `false`：关闭
	 * @default false
	 */
	marginControls?: boolean;
	/** {zh}
	 * @brief 是否启用 X5 内核浏览器的同层播放。
	 * @default 无
	 */
	"x5-video-player-type"?: string;
	/** {zh}
	 * @brief 是否启用 X5 内核浏览器的全屏播放模式。
	 *        - `true`：启用
	 *        - `false`：停用
	 * @default 无
	 */
	"x5-video-player-fullscreen"?: boolean;
	/** {zh}
	 * @brief X5 内核浏览器的横竖屏控制。取值如下：
	 *        - `landscape`：横屏
	 *        - `portrait`：竖屏
	 *        - `landscape|portrait`：跟随手机自动旋转
	 * @default `landscape|portrait`（移动端）
	 */
	"x5-video-orientation"?: "landscape" | "portrait" | "landscape|portrait";
	/** {zh}
	 * @brief 为播放器配置关键点样式。
	 * @default -
	 */
	commonStyle?: ICommonStyle;
	/** {zh}
	 * @brief 是否开启音乐播放模式。开启后，您可还通过 `music` 参数对音乐播放器进行配置。取值如下：
	 *        - `true`：开启音乐播放模式
	 *        - `false`：停用音乐播放模式
	 * @default false
	 */
	isMusic?: boolean;
	/** {zh}
	 * @hidden
	 * 是否开启播放器原生控件菜单（右键触发）
	 * @default false 默认不开启
	 *
	 * @type {boolean}
	 * @memberof IPlayerConfig
	 */
	/** {en}
	 * @hidden
	 */
	enableContextmenu?: boolean;
	/** {zh}
	 * @brief 是否关闭 `video` 标签的事件冒泡。取值如下：
	 *
	 *        - `true`：关闭。
	 *        - `false`：开启。
	 * @default false
	 */
	closeVideoStopPropagation?: boolean;
	/** {zh}
	 * @brief 是否开启右键菜单。取值如下：
	 *        - `true`：是。
	 *        - `false`：否。
	 * @default false
	 */
	enableMenu?: boolean;
	/**
	 * @brief 是否禁用 PC 端点击播放器区域切换播放和暂停功能。
	 * @default false
	 */
	/** {en}
	 * @brief Whether to disable the ability to toggle play and pause by clicking on the player area on PC.
	 */
	closeVideoClick?: boolean;
	/**
	 * @brief <br>- PC 端：是否关闭双击播放器进入全屏的功能。
	 *        - 移动端：是否关闭双击切换暂停和播放的功能。
	 * @default PC 端为 true，移动端为 false
	 */
	/** {en}
	 * @brief pc端: 是否关闭双击播放器进入全屏的能力
	 *        mobile端: 是否关闭双击切换暂停/播放的能力
	 * @default pc端: true， mobile端: false
	 */
	closeVideoDblclick?: boolean;
	/**
	 * @brief （仅 PC 端生效）是否关闭播放器自动失焦的功能。
	 * @default false
	 */
	/** {en}
	 * @brief 是否关闭播放器自动失焦（只在pc端生效）
	 */
	closeDelayBlur?: boolean;
	/**
	 * @brief 播放器 focus 状态自动消失延迟时长，单位为毫秒。
	 * @default pc端: 2000， mobile端: 3000
	 */
	/** {en}
	 * @brief 播放器focus状态自动消失延迟时长，单位为ms
	 */
	inactive?: number;
	/**
	 * @brief （仅 PC 端生效）用户鼠标离开播放器区域后，控制栏隐藏延时时间。若希望鼠标移出播放器区域即隐藏，可设置为 0。
	 * @default 0
	 */
	/** {en}
	 * @brief 用户鼠标离开播放器区域之后，控制栏隐藏延时时间，如果想要鼠标移出播放器区域就隐藏，则配置为0（只在pc端生效）
	 */
	leavePlayerTime?: number;
	/**
	 * @brief 是否禁用播放时触发播放器焦点状态的功能。
	 * @default PC 端为 true，移动端为 false
	 */
	/** {en}
	 * @brief 是否关闭play时触发player焦点状态
	 * @default pc端：true, mobile端：false
	 */
	closePlayVideoFocus?: boolean;
	/**
	 * @brief 是否关闭暂停时触发播放器焦点状态的功能。这样会导致强制呼出控制栏。
	 * @default false
	 */
	/** {en}
	 * @brief 是否关闭pause时触发player焦点状态，会强制呼出控制栏
	 */
	closePauseVideoFocus?: boolean;
	/**
	 * @brief 是否在退出全屏后将页面滚动定位到全屏之前的位置。通常在安卓设备上退出全屏后页面会发生滚动。
	 * @default false
	 */
	/** {en}
	 * @brief 是否需要在退出全屏后滚动定位到全屏之前的位置。（一般安卓下退出全屏后页面会滚动）
	 */
	needFullscreenScroll?: boolean;
	/**
	 * @brief 移动端交互插件配置。
	 * @default -
	 */
	/** {en}
	 * @brief 移动端交互插件配置
	 */
	mobile?: IMobileConfig;
	/**
	 * @brief 播放器中间切换暂停/播放的按钮插件配置
	 * @default -
	 */
	start?: IStartConfig;
	/** {zh}
	 * @brief 是否开启 HLS 视频的 MSE 模式。仅移动端生效。默认情况下，在移动端使用原生 `video` 播放 HLS 视频。开启后，将采用 MSE 方式播放 HLS 视频，实现更好的兼容性、能控制缓存、节省流量。
	 * @notes 仅移动端生效，开启后采用MSE方式播放HLS，默认在移动端使用原生video播放hls
	 */
	enableHlsMSE?: boolean;
	/** {zh}
	 * @brief 在 PC Safari 上是否 HLS 插件播放视频。取值如下：
	 *        - `true`：使用 HLS 插件。SDK 会自动加载 HLS 插件。
	 *        - `false`：不使用 HLS 插件。
	 * @default true
	 */
	useHlsPluginForSafari?: boolean;
	/** {zh}
	 * @brief 是否开启 MP4 视频的 MSE 模式。开启后，将采用 MSE 方式播放 MP4，实现精确的 Seek 加载、视频的无缝切换、流量节省等功能。
	 * @default false
	 */
	enableMp4MSE?: boolean;
	/** {zh}
	 * @brief 播放地址列表。
	 * @default -
	 */
	playList?: Stream[];
	/** {zh}
	 * @brief 默认清晰度。仅当 `playList` 有值时生效。
	 * @default playList第一项
	 */
	defaultDefinition?: string;
	/** {zh}
	 * @brief 插件，可自行选择安装的插件，支持{@link https://h5player.bytedance.com/plugins/ 西瓜播放器插件}。
	 * @default -
	 */
	plugins?: any[];
	/** {zh}
	 * @brief 用于禁用插件。VePlayer 内置了一些常用的功能插件。如需禁用某一内置插件，可传入插件名称（不区分大小写）。
	 * @default []
	 */
	ignores?: string[];
	// /** {zh}
	//  * @brief 默认配置
	//  * @hidden
	//  */
	// /** {en}
	//  * @hidden
	//  */
	// defaultConfig?: IDefaultConfig;
	/** {zh}
	 * @hidden
	 * @brief 模拟mobile
	 */
	/** {en}
	 * @hidden
	 */
	isMobile?: boolean;
	/** {zh}
	 * @brief UMD 依赖备用地址。用于依赖的 CDN 发生网络错误时的降级备用地址。支持的依赖如下：
	 *
	 *        - `hls`：非加密 HLS 播放。
	 *        - `flv`：FLV 播放。
	 *        - `XGVideo`：软解播放。
	 *        - `hlsEncrypt`：加密 HLS 播放。
	 *        - `dash`：DASH 播放。
	 *        - `mp4Encrypt`：加密 MP4 播放。
	 *        - `danmujs`：弹幕。
	 *        - `danmuMask`：蒙版弹幕。
	 *        - `subtitle`：外挂字幕。
	 * @example 以配置hls插件的备用地址为例
	 * ```
	 * const playerSdkIns = new VePlayer({
	 *  url: 'demo.m3u8',
	 *  id: 'video',
	 *  umdUrlMap: {
	 *    hls: '/VePlayerPlugin/hls.js'
	 *  }
	 * })
	 * ```
	 * @default -
	 * @notes 插件可以从{@link https://www.volcengine.com/docs/4/67077 集成SDK} 章节中下载SDK离线包获取
	 */
	umdUrlMap?: Record<string, string>;
	/**
	 * @brief 唯一 ID，用于[私有加密方案](https://www.volcengine.com/docs/4/106524)。
	 * @default -
	 */
	/** {en}
	 */
	unionId?: string;
	/** {zh}
	 * @brief 是否启用软解。取值如下：
	 *
	 *        - `true`：启用。
	 *        - `false`：不启用。
	 * @default false
	 * @listtip - 移动端浏览器不支持 FLV 格式，如果需要播放该格式的视频，请开启软解。
	 *          - 软解播放的解码操作依赖设备 CPU，播放高码率、高分辨率的视频时，对 CPU 占用率较高。
	 */
	useSoftDecoding?: boolean;
	/** {zh}
	 * @brief 是否开启 H.265 自动降级模式。开启 H.265 兼容模式后，VePlayer 会在不支持 H.265 硬解的浏览器环境下，自动降级为兼容模式。取值如下：
	 *
	 *        - `true`：开启 H.265 自动降级模式。
	 *        - `false`：不开启 H.265 自动降级模式。
	 * @default false
	 */
	enableH265Degrade?: boolean;
	/** {zh}
	 * @brief 是否开启视频播放地址过期检测。开启后，播放器会轮询地将播放器所在的客户端时间与过期时间戳进行比较，以判断视频播放地址是否过期。
	 * @default false
	 */
	enableUrlExpireCheck?: boolean;
	/**
	 * @brief 地址的过期时间戳，单位秒(s)，vid模式下不用输入，播放器自动获取。如果是火山引擎的CDN分发地址，在不传入过期时间戳时，则需指定urlType，支持{@link https://www.volcengine.com/docs/4/177191 A-E类型}，其他云厂商或者业务服务器存储的地址不支持。
	 * @default -
	 */
	urlExpireTimestamp?: number;
	/**
	 * @brief 判断视频播放地址过期的阈值。单位为秒。如设置为 500，则 SDK 会在地址过期前 500 秒时就触发过期事件 `Events.MEDIA_EXPIRED`，为您更新地址留足缓冲时间。
	 * @default 60
	 */
	urlExpireDiff?: number;
	/**
	 * @brief 视频播放地址过期检测的时间间隔。单位为毫秒。播放器以这个时间间隔轮询地将播放器所在的客户端时间与过期时间戳进行比较，以判断地址是否过期。
	 * @default 400
	 */
	urlCheckExpireInterval?: number;
	// /** {zh}
	//  * @brief 播放源过期的回调函数。可用来更新播放源数据。
	//  * @default -
	//  */
	// onMediaExpired?: () => Promise<SourceConfig>;
	// /** {zh}
	//  * @brief 临时播放 Token 过期时的回调函数，可用来更新临时播放 Token。
	//  * @default -
	//  */
	// onTokenExpired?: () => Promise<IPlayAuthTokenConfig>;
	/** {zh}
	 * @hidden
	 * @brief 禁用点播日志配置检测，默认开启，如果未配置line_app_id则会播放报错
	 * @default -
	 */
	/** {en}
	 * @hidden
	 */
	disableVodLogOptsCheck?: boolean;
	/** {zh}
	 * @brief 是否开启日志打印。
	 * @default false
	 */
	debug?: boolean;
	// /** {zh}
	//  * @brief 播放器报错信息。支持配置播放异常时显示的异常文案、图片以及是否提供刷新按钮等。
	//  * @default -
	//  */
	// sdkErrorPlugin?: ISdkErrorConfig;
	// /** {zh}
	//  * @brief rtm配置，配置rtm拉流参数
	//  * @notes 传入rtm流url时才生效
	//  * @default -
	//  * @hidden
	//  */
	// /** {en}
	//  * @hidden
	//  */
	// rtm?: IRtmConfig;
	// /** {zh}
	//  * @brief 弹幕及面板配置。支持配置弹幕文字大小、透明度、展示区域等参数。
	//  * @default -
	//  */
	// DanmuPlugin?: IDanmuConfig | boolean;
	// /** {zh}
	//  * @brief 清晰度降级配置。
	//  * @notes 需要先引入DefinitionDemotePlugin插件，plugins: [VePlayer.DefinitionDemotePlugin]
	//  */
	// DefinitionDemotePlugin?: IDefinitionDemotePlugin;
	// /** {zh}
	//  * @hidden
	//  * @brief DASH 播放配置项
	//  * @default -
	//  */
	// /** {en}
	//  * @hidden
	//  */
	// DASHPlugin?: Partial<IDashPluginConfig>;
	// /** {zh}
	//  * @brief HLS 加密播放配置。
	//  * @default -
	//  */
	// EncryptHlsPlugin?: Partial<IEncryptHlsPluginConfig> | boolean;
	// /** {zh}
	//  * @brief 质量日志上报配置。
	//  * @default -
	//  */
	// vodLogOpts?: Partial<IVodLogOptsConfig>;
	/** {zh}
	 * @brief 日志tea的id，一般不需要配置，播放器会自动设置。
	 * @default 火山国内：4951，海外：323254
	 */
	/** {en}
	 * @brief The id of the log tea. Generally, no configuration is required and the player will automatically set it.。
	 * @default 323254
	 */
	logTeaAppId?: number;
	// /** {zh}
	//  * @hidden
	//  * @brief mp4加密播放配置项
	//  * @default -
	//  */
	// /** {en}
	//  * @hidden
	//  */
	// Mp4EncryptPlayer?: Partial<IMp4EncryptPlayerConfig> | boolean;
	// /** {zh}
	//  * @brief 多码率自适应播放配置。
	//  * @default -
	//  */
	// autoBitrateOpts?: IAutoBitrateOpts;
	// /** {zh}
	//  * @brief 动态 Buffer 配置。
	//  * @default -
	//  */
	// adaptRange?: IAdaptRange;
	/** {zh}
	 * @brief 视频时长。
	 * @default -
	 * @hidden
	 */
	/** {en}
	 * @hidden
	 */
	duration?: number;
	// /** {zh}
	//  * @brief 外挂字幕配置。
	//  * @default -
	//  */
	// Subtitle?: ISubtitleConfig;
	// /** {zh}
	//  * @type {IMemoryPlayConfig}
	//  * @memberof IPlayerConfig
	//  * @brief 记忆播放配置。
	//  */
	// MemoryPlay?: IMemoryPlayConfig | boolean;
	// /** {zh}
	//  * @type {IMusicConfig}
	//  * @memberof IPlayerConfig
	//  * @brief 音乐播放器配置。
	//  */
	// music?: IMusicConfig;
	// /** {zh}
	//  * @type {IMusicConfig}
	//  * @memberof IPlayerConfig
	//  * @brief 自动播放配置。
	//  */
	// AutoplayPlugin?: IAutoplayPluginConfig;
	// /** {zh}
	//  * @type { IPlayListConfig }
	//  * @memberof IPlayerConfig
	//  * @brief 播放列表配置。
	//  */
	// playListPlugin?: IPlayListConfig;
	// /** {zh}
	//  * @brief 动态水印配置。
	//  * @default -
	//  */
	// dynamicwatermark?: IWatermarkConfig;
	// /** {zh}
	//  * @brief 进度条预览缩略图配置。
	//  * @default -
	//  */
	// thumbnail?: IThumbnailConfig;
	// /** {zh}
	//  * @brief 进度条标记配置
	//  * @default -
	//  */
	// progressDot?: IDot[];
	/** {zh}
	 * @brief 移动端下倍速、清晰度等选择弹窗的样式
	 *      - `0`: 从页面底部弹出
	 *      - `1`: 从播放器容器内部右侧弹出
	 *      - `2`: 覆盖播放器整个容器的方式弹出
	 * @default `0`
	 */
	/** {en}
	 * @brief The style of the pop-up window for selecting speed, definition, etc. on the mobile terminal
	 *      - `0`: Pops up from the bottom of the page
	 *      - `1`: Pops up from the right side of the player container
	 *      - `2`: Pops up in a way that covers the entire player container
	 * @default `0`
	 */
	mode?: number;
	/** {zh}
	 * @brief seek操作结束之后播放器的状态，如果取值为auto，则维持原播放状态, 默认是seek之后直接播放
	 *      - `play`: 播放
	 *      - `pause`: 暂停
	 *      - `auto`: 保持操作前的状态
	 * @default `play`
	 */
	/** {en}
	 * @brief The state of the player after the seek operation is completed. If the value is auto, the original playback state is maintained. The default is to play directly after seeking.
	 *      - `play`: play
	 *      - `pause`: pause
	 *      - `auto`: keep the status before operation
	 * @default `play`
	 */
	seekedStatus?: "play" | "pause" | "auto";
}


declare namespace BytePlusVePlayer {
  /**
   * Minimal XGPlayer-like interface to expose common controls and events.
   * This mirrors the underlying core player instance returned by VePlayer.
   */
  interface PlayerInstance {
    // Playback controls
    play?: () => Promise<void> | void;
    pause?: () => Promise<void> | void;
    load?: () => void;
    reload?: () => void;
    destroy?: () => void;

    // Media state
    muted?: boolean;
    volume?: number;
    paused?: boolean;
    currentTime?: number;
    duration?: number;
    playbackRate?: number;

    // Source
    src?: string;
    switchURL?: (url: string) => Promise<void> | void;

    // DOM
    video?: HTMLVideoElement;

    // Events
    on?: (event: string, handler: (...args: any[]) => void) => void;
    once?: (event: string, handler: (...args: any[]) => void) => void;
    off?: (event: string, handler: (...args: any[]) => void) => void;
    emit?: (event: string, payload?: any) => void;

    // Plugins / extensions
    getPlugin?: (name: string) => any;

    // Fullscreen helpers (if supported by core)
    requestFullscreen?: () => void;
    exitFullscreen?: () => void;
  }
}

/**
 * VePlayer public surface (subset) aligned with upstream @byteplus/veplayer.
 * Unknown or complex types are intentionally typed as `any` to keep local typing light.
 */
declare class VePlayer {
  constructor(config: any);

  // Core player and data
  player?: BytePlusVePlayer.PlayerInstance | any;
  playerData?: any;

  // Static utilities and metadata
  static sdkVersion: string;
  static prepare: (options: any) => Promise<void>;
  static setPreloadScene: (preloadScene: any, options?: any) => void;
  static readonly preloader: any;
  static readonly preloaderStatus: any;
  static addPreloadList: (list: any[]) => void;
  static setPreloadList: (list: any[]) => Promise<void>;
  static setLicenseConfig: (config: any) => Promise<void>;
  static checkLicense: () => Promise<any>;
  static checkModuleList: () => Promise<string[]>;
  static checkLicenseStatus: () => Promise<any>;
  static checkLicenseModuleAuth: (module: string, featureName: any) => Promise<boolean>;
  static generateEncryptInfo: (
    unionId: string,
    streamType: 'hls' | 'mp4' | 'dash'
  ) => Promise<any | undefined>;

  // Event Emitter helpers
  on(action: string, func: (...args: any[]) => void): void;
  once(action: string, func: (...args: any[]) => void): void;
  off(action: string, func: (...args: any[]) => void): void;
  emit(action: string, payload?: any): void;

  // Source controls
  get src(): string;
  set src(url: any);
  switchURL(url: any): Promise<void> | void;
  updateMediaSource(source: any): Promise<void>;
  switchAuthToken(config: any, isNewVideo?: boolean): Promise<void>;
  updateAuthToken(config: any): Promise<void>;

  // Region info
  get region(): any;
  get userRegion(): any;

  // Plugins
  getPlugin(pluginName: string): any | null;

  // Access to underlying core instance
  getPlayerInstance(): BytePlusVePlayer.PlayerInstance | undefined;

  // Lifecycle
  destroy(): Promise<void> | void;
}

declare global {
  interface Window {
    VePlayer?: typeof VePlayer | any;
  }
}

declare module '@byteplus/veplayer' {
  /**
   * Minimal XGPlayer-like interface for the underlying core player.
   */
  export interface XGPlayer extends BytePlusVePlayer.PlayerInstance {}

  // Export the main SDK class as default, plus its type
  const Player: typeof VePlayer;
  export default Player;
  export { VePlayer };
}

export {};
