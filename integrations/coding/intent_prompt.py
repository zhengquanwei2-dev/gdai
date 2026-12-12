"""Understand a coding brief inside the existing agent turn, without a preflight model call."""


def coding_request(prompt, original_request=None, *, review=False, existing=False, clarification=False):
    rules = """本轮需求理解与执行约定：
在同一次编码任务内，把用户口语整理为目标、修改范围、现有上下文、限制与验收标准，再执行；不要为了润色另开一轮模型请求或要求用户批准一份计划。保留用户原意、具体数值、名称、接口约定，区分明确要求与合理假设。
先列出并读取相关项目文件、参考附件及已有实现，再决定修改位置。结合当前对话处理“这里”“之前那个”等指代，不能凭空猜测附件内容或声称读过未读取的文件。
“好看些”“顺畅些”等低影响模糊要求，结合现有风格落实为间距、对齐、层次、颜色、状态反馈、响应式等具体改进，自主完成并在交付中简述采用的假设。不要因此扩展业务或擅自重做整个项目。
已有项目沿用现有结构、技术栈、接口、数据和功能；未经用户明确要求，不得替换为一套静态模板或删除既有能力。只有空项目且用户要求新建普通静态网页时，才默认交付使用相对资源的 index.html。
缺少关键业务规则、会改变权限/计费/数据含义或涉及未授权不可逆操作时，只提出最少的 1–3 个关键问题；已有上下文能回答的问题不要重复询问。低风险、可独立完成的部分可以继续，不能编造缺失要求。
验收围绕用户目标，使用已有工具做实际检查；工具报错要处理，不能把未执行的浏览器、网络或外部服务验证写成通过。完成时简短说明实际修改、采用的假设和验证结果，不输出内部推理过程。"""
    mode = "本轮为只读审阅：只读取、解释和给出建议，不修改或删除文件；此约束优先于所有实现建议。" if review else (
        "本轮有既有项目：先理解并局部改进，保留已有能力。" if existing else
        "当前没有已发布源码：结合用户目标和附件选择交付形式，不把所有需求都当成静态网页。"
    )
    if clarification and not review:
        mode += "\n如必须先获得上述关键回答且本轮尚未修改文件，用 finish(outcome=\"clarification\", summary=具体问题) 返回；这不是新版本交付。正常修改交付使用 completed 或省略 outcome。"
    if isinstance(original_request, str) and original_request.strip():
        original = "\n\n本轮用户原话（逐字保留，优先用于界定本次需求）：\n" + original_request
        before, matched, after = prompt.rpartition(original_request)
        # The application already includes the request in its context. Mark its
        # boundary instead of sending a second copy of a potentially long brief.
        prompt = before + original + "\n（用户原话结束，后续为补充上下文）\n" + after if matched else prompt + original
    return rules + "\n" + mode + "\n\n项目要求、会话上下文与本轮请求（原内容保留）：\n" + prompt
