# -*- coding: utf-8 -*-
# Copyright (c) 2025 relakkes@gmail.com
#
# This file is part of MediaCrawler project.
# Repository: https://github.com/NanmiCoder/MediaCrawler/blob/main/config/base_config.py
# GitHub: https://github.com/NanmiCoder
# Licensed under NON-COMMERCIAL LEARNING LICENSE 1.1
#

# 澹版槑锛氭湰浠ｇ爜浠呬緵瀛︿範鍜岀爺绌剁洰鐨勪娇鐢ㄣ€備娇鐢ㄨ€呭簲閬靛畧浠ヤ笅鍘熷垯锛?
# 1. 涓嶅緱鐢ㄤ簬浠讳綍鍟嗕笟鐢ㄩ€斻€?
# 2. 浣跨敤鏃跺簲閬靛畧鐩爣骞冲彴鐨勪娇鐢ㄦ潯娆惧拰robots.txt瑙勫垯銆?
# 3. 涓嶅緱杩涜澶ц妯＄埇鍙栨垨瀵瑰钩鍙伴€犳垚杩愯惀骞叉壈銆?
# 4. 搴斿悎鐞嗘帶鍒惰姹傞鐜囷紝閬垮厤缁欑洰鏍囧钩鍙板甫鏉ヤ笉蹇呰鐨勮礋鎷呫€?
# 5. 涓嶅緱鐢ㄤ簬浠讳綍闈炴硶鎴栦笉褰撶殑鐢ㄩ€斻€?
#
# 璇︾粏璁稿彲鏉℃璇峰弬闃呴」鐩牴鐩綍涓嬬殑LICENSE鏂囦欢銆?
# 浣跨敤鏈唬鐮佸嵆琛ㄧず鎮ㄥ悓鎰忛伒瀹堜笂杩板師鍒欏拰LICENSE涓殑鎵€鏈夋潯娆俱€?

# 鍩虹閰嶇疆
PLATFORM = "xhs"  # 骞冲彴锛寈hs | dy | ks | bili | wb | tieba | zhihu
KEYWORDS = "缂栫▼鍓笟,缂栫▼鍏艰亴"  # 鍏抽敭璇嶆悳绱㈤厤缃紝浠ヨ嫳鏂囬€楀彿鍒嗛殧
LOGIN_TYPE = "qrcode"  # qrcode or phone or cookie
COOKIES = ""
CRAWLER_TYPE = (
    "search"  # 鐖彇绫诲瀷锛宻earch(鍏抽敭璇嶆悳绱? | detail(甯栧瓙璇︽儏)| creator(鍒涗綔鑰呬富椤垫暟鎹?
)
# 鏄惁寮€鍚?IP 浠ｇ悊
ENABLE_IP_PROXY = False

# 浠ｇ悊IP姹犳暟閲?
IP_PROXY_POOL_COUNT = 2

# 浠ｇ悊IP鎻愪緵鍟嗗悕绉?
IP_PROXY_PROVIDER_NAME = "kuaidaili"  # kuaidaili | wandouhttp

# 璁剧疆涓篢rue涓嶄細鎵撳紑娴忚鍣紙鏃犲ご娴忚鍣級
# 璁剧疆False浼氭墦寮€涓€涓祻瑙堝櫒
# 灏忕孩涔﹀鏋滀竴鐩存壂鐮佺櫥褰曚笉閫氳繃锛屾墦寮€娴忚鍣ㄦ墜鍔ㄨ繃涓€涓嬫粦鍔ㄩ獙璇佺爜
# 鎶栭煶濡傛灉涓€鐩存彁绀哄け璐ワ紝鎵撳紑娴忚鍣ㄧ湅涓嬫槸鍚︽壂鐮佺櫥褰曚箣鍚庡嚭鐜颁簡鎵嬫満鍙烽獙璇侊紝濡傛灉鍑虹幇浜嗘墜鍔ㄨ繃涓€涓嬪啀璇曘€?
HEADLESS = False

# 鏄惁淇濆瓨鐧诲綍鐘舵€?
SAVE_LOGIN_STATE = True

# ==================== CDP (Chrome DevTools Protocol) 閰嶇疆 ====================
# 鏄惁鍚敤CDP妯″紡 - 浣跨敤鐢ㄦ埛鐜版湁鐨凜hrome/Edge娴忚鍣ㄨ繘琛岀埇鍙栵紝鎻愪緵鏇村ソ鐨勫弽妫€娴嬭兘鍔?
# 鍚敤鍚庡皢鑷姩妫€娴嬪苟鍚姩鐢ㄦ埛鐨凜hrome/Edge娴忚鍣紝閫氳繃CDP鍗忚杩涜鎺у埗
# 杩欑鏂瑰紡浣跨敤鐪熷疄鐨勬祻瑙堝櫒鐜锛屽寘鎷敤鎴风殑鎵╁睍銆丆ookie鍜岃缃紝澶уぇ闄嶄綆琚娴嬬殑椋庨櫓
ENABLE_CDP_MODE = True

# CDP璋冭瘯绔彛锛岀敤浜庝笌娴忚鍣ㄩ€氫俊
# 濡傛灉绔彛琚崰鐢紝绯荤粺浼氳嚜鍔ㄥ皾璇曚笅涓€涓彲鐢ㄧ鍙?
CDP_DEBUG_PORT = 9223

# 鑷畾涔夋祻瑙堝櫒璺緞锛堝彲閫夛級
# 濡傛灉涓虹┖锛岀郴缁熶細鑷姩妫€娴婥hrome/Edge鐨勫畨瑁呰矾寰?
# Windows绀轰緥: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
# macOS绀轰緥: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CUSTOM_BROWSER_PATH = ""

# CDP妯″紡涓嬫槸鍚﹀惎鐢ㄦ棤澶存ā寮?
# 娉ㄦ剰锛氬嵆浣胯缃负True锛屾煇浜涘弽妫€娴嬪姛鑳藉湪鏃犲ご妯″紡涓嬪彲鑳芥晥鏋滀笉浣?
CDP_HEADLESS = False

# 娴忚鍣ㄥ惎鍔ㄨ秴鏃舵椂闂达紙绉掞級
BROWSER_LAUNCH_TIMEOUT = 60

# 鏄惁鍦ㄧ▼搴忕粨鏉熸椂鑷姩鍏抽棴娴忚鍣?
# 璁剧疆涓篎alse鍙互淇濇寔娴忚鍣ㄨ繍琛岋紝渚夸簬璋冭瘯
AUTO_CLOSE_BROWSER = True

# 鏁版嵁淇濆瓨绫诲瀷閫夐」閰嶇疆,鏀寔鍏绫诲瀷锛歝sv銆乨b銆乯son銆乻qlite銆乪xcel銆乸ostgres, 鏈€濂戒繚瀛樺埌DB锛屾湁鎺掗噸鐨勫姛鑳姐€?
SAVE_DATA_OPTION = "json"  # csv or db or json or sqlite or excel or postgres

# 鐢ㄦ埛娴忚鍣ㄧ紦瀛樼殑娴忚鍣ㄦ枃浠堕厤缃?
USER_DATA_DIR = "%s_user_data_dir"  # %s will be replaced by platform name

# 鐖彇寮€濮嬮〉鏁?榛樿浠庣涓€椤靛紑濮?
START_PAGE = 1

# 鐖彇瑙嗛/甯栧瓙鐨勬暟閲忔帶鍒讹紙0 琛ㄧず涓嶉檺鍒讹級
CRAWLER_MAX_NOTES_COUNT = 0

# 骞跺彂鐖櫕鏁伴噺鎺у埗
MAX_CONCURRENCY_NUM = 6

# 鏄惁寮€鍚埇濯掍綋妯″紡锛堝寘鍚浘鐗囨垨瑙嗛璧勬簮锛夛紝榛樿涓嶅紑鍚埇濯掍綋
ENABLE_GET_MEIDAS = False

# 鏄惁寮€鍚埇璇勮妯″紡, 榛樿寮€鍚埇璇勮
ENABLE_GET_COMMENTS = True

# 鐖彇涓€绾ц瘎璁虹殑鏁伴噺鎺у埗(鍗曡棰?甯栧瓙锛? 琛ㄧず涓嶉檺鍒?
CRAWLER_MAX_COMMENTS_COUNT_SINGLENOTES = 0

# 鏄惁寮€鍚埇浜岀骇璇勮妯″紡, 榛樿涓嶅紑鍚埇浜岀骇璇勮
# 鑰佺増鏈」鐩娇鐢ㄤ簡 db, 鍒欓渶鍙傝€?schema/tables.sql line 287 澧炲姞琛ㄥ瓧娈?
ENABLE_GET_SUB_COMMENTS = False

# ==================== 璇勮杩囨护閰嶇疆 ====================
# 璇勮杩囨护妯″紡: all(鍏ㄩ儴), image_only(浠呭浘鐗囪瘎璁?, text_match(鍖归厤鐗瑰畾鏂囧瓧)
COMMENT_FILTER_MODE = "all"
# 褰揅OMMENT_FILTER_MODE涓簍ext_match鏃讹紝闇€瑕佸尮閰嶇殑鏂囧瓧锛堝涓叧閿瘝鐢ㄩ€楀彿鍒嗛殧锛?
COMMENT_FILTER_TEXT = ""

# ==================== 鍘婚噸涓庡閲忕埇鍙栭厤缃?====================
# 鍘婚噸妯″紡: none(涓嶅幓閲?, strict(涓ユ牸鍘婚噸), incremental(澧為噺妯″紡)
# - none: 涓嶅幓閲嶏紝姣忔鐖彇閮戒繚瀛樻墍鏈夊唴瀹癸紙浼氶噸澶嶏級
# - strict: 涓ユ牸鍘婚噸锛屽凡瀛樺湪鐨勫唴瀹笽D瀹屽叏璺宠繃
# - incremental: 澧為噺妯″紡锛屽熀浜庝笂娆＄埇鍙栨椂闂村彧鑾峰彇鏂板唴瀹?
DEDUP_MODE = "strict"

# 鏄惁寮哄埗鏇存柊锛堝拷鐣ュ幓閲嶏紝寮哄埗閲嶆柊鐖彇宸插瓨鍦ㄧ殑鍐呭锛?
FORCE_UPDATE = False

# 鍏抽敭璇嶅幓閲嶆椂闂撮棿闅旓紙灏忔椂锛夛紝鍦ㄦ寚瀹氭椂闂村唴鐩稿悓鍏抽敭璇嶄笉浼氶噸澶嶇埇鍙?
# 璁剧疆涓?琛ㄧず姣忔杩愯閮界埇鍙栵紝涓嶅彈鏃堕棿闄愬埗
KEYWORD_DEDUP_HOURS = 24

# 璇嶄簯鐩稿叧
# 鏄惁寮€鍚敓鎴愯瘎璁鸿瘝浜戝浘
ENABLE_GET_WORDCLOUD = False
# 鑷畾涔夎瘝璇強鍏跺垎缁?
# 娣诲姞瑙勫垯锛歺x:yy 鍏朵腑xx涓鸿嚜瀹氫箟娣诲姞鐨勮瘝缁勶紝yy涓哄皢xx璇ヨ瘝缁勫垎鍒扮殑缁勫悕銆?
CUSTOM_WORDS = {
    "gaopin_ci": "zhuanye_shuyu",  # example custom word
}

# 鍋滅敤(绂佺敤)璇嶆枃浠惰矾寰?
STOP_WORDS_FILE = "./docs/hit_stopwords.txt"

# 涓枃瀛椾綋鏂囦欢璺緞
FONT_PATH = "./docs/STZHONGS.TTF"

# 鐖彇闂撮殧鏃堕棿
CRAWLER_MAX_SLEEP_SEC = 0.3

# File lock settings for cross-process JSON/CSV writes
FILE_LOCK_TIMEOUT_SEC = 30.0
FILE_LOCK_STALE_SEC = 120.0

from .bilibili_config import *
from .xhs_config import *
from .dy_config import *
from .ks_config import *
from .weibo_config import *
from .tieba_config import *
from .zhihu_config import *

